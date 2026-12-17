from decimal import Decimal

from django.core.cache import cache
from django.urls import reverse
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.menu.models import CustomizationOption, FoodCategory, FoodItem
from apps.orders.models import Order, OrderItem

PASSWORD = "Campus!Eats2026"


class ManagerApiTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.manager = User.objects.create_user(
            username="m2@example.com", email="m2@example.com", password=PASSWORD, role="manager")
        self.staff = User.objects.create_user(
            username="s2@example.com", email="s2@example.com", password=PASSWORD, role="staff")
        self.customer = User.objects.create_user(
            username="c2@example.com", email="c2@example.com", password=PASSWORD)
        self.category = FoodCategory.objects.create(name="Bites")
        self.item = FoodItem.objects.create(category=self.category, name="Smocha", price=Decimal("70.00"))
        self.client.force_authenticate(self.manager)

    def test_only_managers_can_manage_the_menu_and_stock(self):
        urls = [reverse("manage-item-list"), reverse("manage-category-list"), reverse("manage-inventory-list")]
        for url in urls:
            self.assertEqual(self.client.get(url).status_code, 200)
        for user in (self.staff, self.customer):
            self.client.force_authenticate(user)
            for url in urls:
                self.assertEqual(self.client.get(url).status_code, 403)

    def test_create_category_and_reject_duplicates(self):
        url = reverse("manage-category-list")
        self.assertEqual(self.client.post(url, {"name": "Drinks"}, format="json").status_code, 201)
        self.assertEqual(self.client.post(url, {"name": "Drinks"}, format="json").status_code, 400)

    def test_create_an_item_and_validate_the_price(self):
        url = reverse("manage-item-list")
        data = {"category": self.category.id, "name": "Mandazi", "price": "10.00", "prep_minutes": 5}
        res = self.client.post(url, data, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["name"], "Mandazi")
        res = self.client.post(url, {**data, "price": "0"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("price", res.data)

    def test_price_and_availability_changes_reach_the_public_menu(self):
        url = reverse("manage-item-detail", kwargs={"pk": self.item.id})
        res = self.client.patch(url, {"price": "90.00", "is_available": False}, format="json")
        self.assertEqual(res.status_code, 200)
        public = self.client.get(reverse("item-detail", kwargs={"pk": self.item.id}))
        self.assertEqual(public.data["price"], "90.00")
        self.assertFalse(public.data["is_available"])

    def test_category_with_items_cannot_be_deleted(self):
        url = reverse("manage-category-detail", kwargs={"pk": self.category.id})
        self.assertEqual(self.client.delete(url).status_code, 400)
        empty = FoodCategory.objects.create(name="Empty")
        self.assertEqual(
            self.client.delete(reverse("manage-category-detail", kwargs={"pk": empty.id})).status_code, 204)

    def test_ordered_items_cannot_be_deleted(self):
        order = Order.objects.create(
            reference="CE-261212-M001", customer=self.customer, fulfilment_type="collection",
            payment_method="cash", contact_phone="254712345678", subtotal=Decimal("70.00"),
            delivery_fee=Decimal("0.00"), total=Decimal("70.00"),
        )
        OrderItem.objects.create(
            order=order, food_item=self.item, name="Smocha", unit_price=Decimal("70.00"),
            quantity=1, line_total=Decimal("70.00"),
        )
        res = self.client.delete(reverse("manage-item-detail", kwargs={"pk": self.item.id}))
        self.assertEqual(res.status_code, 400)
        unused = FoodItem.objects.create(category=self.category, name="Unused", price=Decimal("5.00"))
        self.assertEqual(
            self.client.delete(reverse("manage-item-detail", kwargs={"pk": unused.id})).status_code, 204)

    def test_extras_can_be_added_edited_and_removed(self):
        res = self.client.post(
            reverse("manage-option-list"),
            {"food_item": self.item.id, "name": "Extra Smokie", "extra_price": "40.00"}, format="json")
        self.assertEqual(res.status_code, 201)
        url = reverse("manage-option-detail", kwargs={"pk": res.data["id"]})
        res = self.client.patch(url, {"extra_price": "50.00"}, format="json")
        self.assertEqual(res.data["extra_price"], "50.00")
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(CustomizationOption.objects.exists())

    def test_inventory_adjustments_and_history(self):
        def url(name):
            return reverse(f"manage-inventory-{name}", kwargs={"pk": self.item.id})

        rows = self.client.get(reverse("manage-inventory-list")).data
        self.assertFalse(next(r for r in rows if r["id"] == self.item.id)["tracked"])

        res = self.client.post(url("configure"), {"quantity": 10, "reorder_threshold": 3}, format="json")
        self.assertEqual((res.data["quantity"], res.data["tracked"]), (10, True))
        res = self.client.post(url("adjust"), {"change": -4, "reason": "Wastage"}, format="json")
        self.assertEqual(res.data["quantity"], 6)
        self.assertEqual(self.client.post(url("adjust"), {"change": -7}, format="json").status_code, 400)

        moves = self.client.get(url("movements"))
        self.assertEqual([m["change"] for m in moves.data], [-4, 10])          # newest first
        res = self.client.post(url("configure"), {"quantity": None}, format="json")
        self.assertFalse(res.data["tracked"])

    def test_untracked_items_cannot_be_adjusted(self):
        url = reverse("manage-inventory-adjust", kwargs={"pk": self.item.id})
        self.assertEqual(self.client.post(url, {"change": 5}, format="json").status_code, 400)