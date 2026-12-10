import re
import uuid
from decimal import Decimal

from django.core.cache import cache
from django.urls import reverse
from rest_framework.test import APITestCase

from apps.accounts.models import CustomerProfile, User
from apps.delivery.models import CampusResidence, Delivery
from apps.menu.models import CustomizationOption, FoodCategory, FoodItem

from .models import Order

PASSWORD = "Campus!Eats2026"


class OrderTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(username="a@example.com", email="a@example.com", password=PASSWORD)
        CustomerProfile.objects.create(user=self.user, phone="254712345678")
        self.other = User.objects.create_user(username="b@example.com", email="b@example.com", password=PASSWORD)

        category = FoodCategory.objects.create(name="Quick Bites")
        self.smocha = FoodItem.objects.create(category=category, name="Smocha", price=Decimal("70.00"))
        self.sold_out = FoodItem.objects.create(
            category=category, name="Pilau", price=Decimal("200.00"), is_available=False
        )
        self.extra = CustomizationOption.objects.create(
            food_item=self.smocha, name="Extra Smokie", extra_price=Decimal("40.00")
        )
        self.foreign_option = CustomizationOption.objects.create(
            food_item=self.sold_out, name="Kachumbari", extra_price=Decimal("20.00")
        )
        self.residence = CampusResidence.objects.create(name="Residence A")
        self.client.force_authenticate(self.user)

    def payload(self, **overrides):
        data = {
            "items": [{"item": self.smocha.id, "quantity": 2, "options": [self.extra.id], "note": "No onions"}],
            "fulfilment_type": "collection",
            "payment_method": "cash",
        }
        data.update(overrides)
        return data

    def place(self, **overrides):
        return self.client.post(reverse("order-list"), self.payload(**overrides), format="json")

    # ---------- pricing ----------
    def test_server_calculates_totals_and_ignores_client_prices(self):
        items = [{"item": self.smocha.id, "quantity": 2, "options": [self.extra.id], "price": "1.00"}]
        res = self.place(items=items, total="1.00", subtotal="1.00")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["subtotal"], "220.00")     # (70 + 40) x 2
        self.assertEqual(res.data["delivery_fee"], "0.00")
        self.assertEqual(res.data["total"], "220.00")

    def test_prices_are_snapshotted(self):
        self.place()
        self.smocha.price = Decimal("100.00")
        self.smocha.save()
        order = Order.objects.get()
        line = order.items.get()
        self.assertEqual(line.name, "Smocha")
        self.assertEqual(line.unit_price, Decimal("70.00"))
        self.assertEqual(order.total, Decimal("220.00"))

    def test_reference_format(self):
        res = self.place()
        self.assertRegex(res.data["reference"], r"^CE-\d{6}-[A-Z2-9]{4}$")

    # ---------- validation ----------
    def test_unavailable_item_is_rejected(self):
        res = self.place(items=[{"item": self.sold_out.id, "quantity": 1}])
        self.assertEqual(res.status_code, 400)
        self.assertIn("items", res.data)

    def test_option_belonging_to_another_item_is_rejected(self):
        res = self.place(items=[{"item": self.smocha.id, "quantity": 1, "options": [self.foreign_option.id]}])
        self.assertEqual(res.status_code, 400)

    def test_quantity_limits(self):
        for quantity in (0, 21):
            res = self.place(items=[{"item": self.smocha.id, "quantity": quantity}])
            self.assertEqual(res.status_code, 400)

    def test_empty_cart_is_rejected(self):
        self.assertEqual(self.place(items=[]).status_code, 400)

    def test_phone_defaults_to_profile(self):
        self.assertEqual(self.place().data["contact_phone"], "254712345678")

    # ---------- fulfilment ----------
    def test_delivery_requires_a_destination(self):
        res = self.place(fulfilment_type="delivery", payment_method="mpesa")
        self.assertEqual(res.status_code, 400)
        self.assertIn("residence", res.data)

    def test_residence_delivery_requires_a_room_number(self):
        res = self.place(fulfilment_type="delivery", payment_method="mpesa", residence=self.residence.id)
        self.assertEqual(res.status_code, 400)
        self.assertIn("room_number", res.data)

    def test_delivery_order_is_created_with_free_delivery(self):
        res = self.place(fulfilment_type="delivery", payment_method="mpesa",
                         residence=self.residence.id, room_number="B12", delivery_instructions="Call me")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["delivery_fee"], "0.00")
        self.assertEqual(res.data["total"], res.data["subtotal"])
        self.assertEqual(res.data["delivery"]["destination_name"], "Residence A")
        self.assertEqual(res.data["delivery"]["status"], "awaiting_assignment")

    def test_inactive_residence_is_rejected(self):
        self.residence.is_active = False
        self.residence.save()
        res = self.place(fulfilment_type="delivery", payment_method="mpesa",
                         residence=self.residence.id, room_number="B12")
        self.assertEqual(res.status_code, 400)

    def test_cash_is_not_allowed_for_delivery(self):
        res = self.place(fulfilment_type="delivery", payment_method="cash",
                         residence=self.residence.id, room_number="B12")
        self.assertEqual(res.status_code, 400)
        self.assertIn("payment_method", res.data)

    def test_collection_ignores_delivery_fields(self):
        res = self.place(residence=self.residence.id, room_number="B12")
        self.assertEqual(res.status_code, 201)
        self.assertIsNone(res.data["delivery"])
        self.assertEqual(Delivery.objects.count(), 0)

    # ---------- duplicates and access ----------
    def test_idempotency_key_prevents_duplicate_orders(self):
        key = str(uuid.uuid4())
        first = self.place(idempotency_key=key)
        second = self.place(idempotency_key=key)
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(first.data["reference"], second.data["reference"])
        self.assertEqual(Order.objects.count(), 1)

    def test_customers_only_see_their_own_orders(self):
        reference = self.place().data["reference"]
        self.client.force_authenticate(self.other)
        self.assertEqual(self.client.get(reverse("order-list")).data, [])
        res = self.client.get(reverse("order-detail", kwargs={"reference": reference}))
        self.assertEqual(res.status_code, 404)

    def test_login_is_required(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.place().status_code, 403)

    # ---------- residences ----------
    def test_residence_list_shows_only_active_ones(self):
        CampusResidence.objects.create(name="Closed Hostel", is_active=False)
        res = self.client.get(reverse("residence-list"))
        names = [r["name"] for r in res.data["results"]] if isinstance(res.data, dict) else [r["name"] for r in res.data]
        self.assertEqual(names, ["Residence A"])

class PinDeliveryTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(username="p@example.com", email="p@example.com", password=PASSWORD)
        CustomerProfile.objects.create(user=self.user, phone="254712345678")
        category = FoodCategory.objects.create(name="Quick Bites")
        self.item = FoodItem.objects.create(category=category, name="Smocha", price=Decimal("70.00"))
        # These two residences define the delivery area (plus the margin from settings)
        self.west = CampusResidence.objects.create(
            name="West Hostel", latitude=Decimal("-0.396000"), longitude=Decimal("36.950000"))
        self.east = CampusResidence.objects.create(
            name="East Hostel", latitude=Decimal("-0.394000"), longitude=Decimal("36.960000"))
        self.client.force_authenticate(self.user)

    def place(self, **extra):
        payload = {
            "items": [{"item": self.item.id, "quantity": 1}],
            "fulfilment_type": "delivery",
            "payment_method": "mpesa",
        }
        payload.update(extra)
        return self.client.post(reverse("order-list"), payload, format="json")

    def test_area_covers_residences_plus_margin(self):
        res = self.client.get(reverse("delivery-area"))
        self.assertEqual(res.status_code, 200)
        bounds = res.data["bounds"]
        self.assertLess(bounds["south"], -0.396)
        self.assertGreater(bounds["north"], -0.394)
        self.assertLess(bounds["west"], 36.95)
        self.assertGreater(bounds["east"], 36.96)

    def test_area_is_null_without_coordinates(self):
        CampusResidence.objects.update(latitude=None, longitude=None)
        self.assertIsNone(self.client.get(reverse("delivery-area")).data["bounds"])

    def test_pin_inside_the_area_is_accepted(self):
        res = self.place(latitude=-0.395, longitude=36.955, destination_name="Block C, Greens")
        self.assertEqual(res.status_code, 201)
        delivery = res.data["delivery"]
        self.assertEqual(delivery["destination_name"], "Block C, Greens")
        self.assertEqual(Decimal(delivery["latitude"]), Decimal("-0.395000"))
        self.assertEqual(Decimal(delivery["longitude"]), Decimal("36.955000"))
        self.assertEqual(res.data["delivery_fee"], "0.00")

    def test_pin_outside_the_area_is_rejected(self):
        res = self.place(latitude=-0.5, longitude=36.955, destination_name="Far away")
        self.assertEqual(res.status_code, 400)
        self.assertIn("latitude", res.data)
        self.assertEqual(Order.objects.count(), 0)

    def test_pin_needs_a_place_name(self):
        res = self.place(latitude=-0.395, longitude=36.955)
        self.assertEqual(res.status_code, 400)
        self.assertIn("destination_name", res.data)

    def test_pin_coordinates_are_rounded_to_six_places(self):
        res = self.place(latitude=-0.39512345678, longitude=36.95512345678, destination_name="Gate")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(Decimal(res.data["delivery"]["latitude"]), Decimal("-0.395123"))

    def test_residence_delivery_copies_the_coordinates(self):
        res = self.place(residence=self.west.id, room_number="A1")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(Decimal(res.data["delivery"]["latitude"]), Decimal("-0.396000"))

    def test_cash_is_still_rejected_for_pin_deliveries(self):
        res = self.place(payment_method="cash", latitude=-0.395, longitude=36.955, destination_name="Gate")
        self.assertEqual(res.status_code, 400)
        self.assertIn("payment_method", res.data)