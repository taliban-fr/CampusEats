from decimal import Decimal

from django.core.cache import cache
from django.urls import reverse
from rest_framework.exceptions import ValidationError
from rest_framework.test import APITestCase

from apps.accounts.models import CustomerProfile, User
from apps.menu.models import FoodCategory, FoodItem
from apps.orders import workflow
from apps.orders.models import Order

from . import services
from .models import InventoryRecord, StockMovement

PASSWORD = "Campus!Eats2026"


class StockRuleTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(username="i@example.com", email="i@example.com", password=PASSWORD)
        CustomerProfile.objects.create(user=self.user, phone="254712345678")
        self.staff = User.objects.create_user(
            username="is@example.com", email="is@example.com", password=PASSWORD, role="staff")
        category = FoodCategory.objects.create(name="Bites")
        self.smocha = FoodItem.objects.create(category=category, name="Smocha", price=Decimal("70.00"))
        self.chapati = FoodItem.objects.create(category=category, name="Chapati", price=Decimal("20.00"))
        self.record = InventoryRecord.objects.create(food_item=self.smocha, quantity=5, reorder_threshold=2)
        self.client.force_authenticate(self.user)

    def place(self, *lines):
        items = [{"item": item.id, "quantity": qty} for item, qty in lines]
        payload = {"items": items, "fulfilment_type": "collection", "payment_method": "cash"}
        return self.client.post(reverse("order-list"), payload, format="json")

    def stock(self):
        self.record.refresh_from_db()
        return self.record.quantity

    def test_ordering_reduces_stock_and_is_logged(self):
        res = self.place((self.smocha, 2))
        self.assertEqual(res.status_code, 201)
        self.assertEqual(self.stock(), 3)
        move = StockMovement.objects.get()
        self.assertEqual((move.change, move.quantity_after), (-2, 3))
        self.assertEqual(move.order.reference, res.data["reference"])

    def test_cannot_order_more_than_is_in_stock(self):
        res = self.place((self.smocha, 6))
        self.assertEqual(res.status_code, 400)
        self.assertIn("Only 5", str(res.data["items"]))
        self.assertEqual(self.stock(), 5)
        self.assertEqual(Order.objects.count(), 0)

    def test_lines_for_the_same_item_are_counted_together(self):
        res = self.place((self.smocha, 3), (self.smocha, 3))
        self.assertEqual(res.status_code, 400)
        self.assertEqual(self.stock(), 5)

    def test_selling_the_last_unit_marks_the_item_sold_out(self):
        InventoryRecord.objects.filter(pk=self.record.pk).update(quantity=1)
        self.assertEqual(self.place((self.smocha, 1)).status_code, 201)
        self.smocha.refresh_from_db()
        self.assertFalse(self.smocha.is_available)
        self.assertEqual(self.place((self.smocha, 1)).status_code, 400)

    def test_restocking_a_sold_out_item_brings_it_back(self):
        InventoryRecord.objects.filter(pk=self.record.pk).update(quantity=1)
        self.place((self.smocha, 1))
        services.adjust_stock(self.smocha.id, 10, "Restock", self.staff)
        self.smocha.refresh_from_db()
        self.assertTrue(self.smocha.is_available)
        self.assertEqual(self.stock(), 10)

    def test_cancelling_an_order_returns_the_stock(self):
        res = self.place((self.smocha, 2))
        order = Order.objects.get(reference=res.data["reference"])
        workflow.change_status(order, "cancelled", self.staff)
        self.assertEqual(self.stock(), 5)
        self.assertTrue(StockMovement.objects.filter(change=2, order=order).exists())

    def test_items_without_stock_tracking_are_unlimited(self):
        self.assertEqual(self.place((self.chapati, 20)).status_code, 201)
        self.assertFalse(InventoryRecord.objects.filter(food_item=self.chapati).exists())

    def test_stock_cannot_go_below_zero(self):
        with self.assertRaises(ValidationError):
            services.adjust_stock(self.smocha.id, -6, "Wastage", self.staff)
        self.assertEqual(self.stock(), 5)

    def test_menu_shows_how_many_are_left_only_when_stock_is_low(self):
        def left():
            res = self.client.get(reverse("item-detail", kwargs={"pk": self.smocha.id}))
            return res.data["stock_left"]

        self.assertIsNone(left())
        self.place((self.smocha, 3))                   # 2 left: at the reorder level
        self.assertEqual(left(), 2)