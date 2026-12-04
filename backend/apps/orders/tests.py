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
    def test_delivery_requires_residence_and_room(self):
        res = self.place(fulfilment_type="delivery", payment_method="mpesa")
        self.assertEqual(res.status_code, 400)
        self.assertIn("residence", res.data)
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