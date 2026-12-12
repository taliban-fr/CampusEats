from datetime import timedelta
from decimal import Decimal

from django.core.cache import cache
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.orders.models import Order, OrderEvent
from apps.payments.models import Payment

PASSWORD = "Campus!Eats2026"


class StaffApiTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.staff = User.objects.create_user(
            username="s@example.com", email="s@example.com", password=PASSWORD, role="staff")
        self.customer = User.objects.create_user(
            username="c@example.com", email="c@example.com", password=PASSWORD)
        self.client.force_authenticate(self.staff)
        self.counter = 0

    def make_order(self, method="cash", status="pending", payment_status="unpaid", total="220.00", days_ago=0):
        self.counter += 1
        order = Order.objects.create(
            reference=f"CE-261211-S{self.counter:03d}", customer=self.customer,
            fulfilment_type="collection", payment_method=method, status=status,
            payment_status=payment_status, contact_phone="254712345678",
            subtotal=Decimal(total), delivery_fee=Decimal("0.00"), total=Decimal(total),
        )
        if days_ago:
            Order.objects.filter(pk=order.pk).update(created_at=timezone.now() - timedelta(days=days_ago))
        return order

    def move(self, order, status):
        url = reverse("staff-order-transition", kwargs={"reference": order.reference})
        return self.client.post(url, {"status": status}, format="json")

    # ---------- access ----------
    def test_customers_cannot_use_the_staff_api(self):
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.get(reverse("staff-order-list")).status_code, 403)
        self.assertEqual(self.client.get(reverse("staff-dashboard")).status_code, 403)

    def test_visitors_cannot_use_the_staff_api(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(reverse("staff-order-list")).status_code, 403)

    # ---------- listing ----------
    def test_list_filters_by_status_and_search(self):
        active = self.make_order(status="pending")
        done = self.make_order(status="completed", payment_status="paid")
        res = self.client.get(reverse("staff-order-list"), {"status": "active"})
        self.assertEqual([o["reference"] for o in res.data], [active.reference])
        res = self.client.get(reverse("staff-order-list"), {"q": done.reference})
        self.assertEqual([o["reference"] for o in res.data], [done.reference])

    # ---------- the workflow ----------
    def test_cash_order_can_be_confirmed_and_is_logged(self):
        order = self.make_order()
        res = self.move(order, "confirmed")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["status"], "confirmed")
        self.assertEqual(OrderEvent.objects.filter(order=order).count(), 1)

    def test_unpaid_mpesa_order_cannot_be_confirmed(self):
        order = self.make_order(method="mpesa")
        self.assertEqual(self.move(order, "confirmed").status_code, 400)
        Order.objects.filter(pk=order.pk).update(payment_status="paid")
        self.assertEqual(self.move(order, "confirmed").status_code, 200)

    def test_steps_cannot_be_skipped(self):
        self.assertEqual(self.move(self.make_order(), "ready").status_code, 400)

    def test_order_cannot_complete_until_paid(self):
        order = self.make_order(status="ready")
        self.assertEqual(self.move(order, "completed").status_code, 400)
        Order.objects.filter(pk=order.pk).update(payment_status="paid")
        self.assertEqual(self.move(order, "completed").status_code, 200)

    def test_order_cannot_be_cancelled_once_preparing(self):
        self.assertEqual(self.move(self.make_order(status="preparing"), "cancelled").status_code, 400)

    def test_finished_orders_are_final(self):
        done = self.make_order(status="completed", payment_status="paid")
        self.assertEqual(self.move(done, "pending").status_code, 400)

    def test_actions_explain_why_a_step_is_blocked(self):
        order = self.make_order(method="mpesa")
        res = self.client.get(reverse("staff-order-detail", kwargs={"reference": order.reference}))
        confirm = next(a for a in res.data["actions"] if a["status"] == "confirmed")
        self.assertFalse(confirm["allowed"])
        self.assertIn("M-Pesa", confirm["reason"])

    # ---------- cash ----------
    def test_mark_cash_received(self):
        order = self.make_order()
        url = reverse("staff-order-mark-paid", kwargs={"reference": order.reference})
        self.assertEqual(self.client.post(url).status_code, 200)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, "paid")
        payment = Payment.objects.get(order=order)
        self.assertEqual((payment.method, payment.status), ("cash", "success"))
        self.assertEqual(payment.amount, Decimal("220.00"))
        self.assertEqual(self.client.post(url).status_code, 400)        # not twice

    def test_staff_cannot_mark_mpesa_orders_paid(self):
        order = self.make_order(method="mpesa")
        url = reverse("staff-order-mark-paid", kwargs={"reference": order.reference})
        self.assertEqual(self.client.post(url).status_code, 400)

    # ---------- dashboard ----------
    def test_dashboard_counts_todays_orders(self):
        self.make_order(status="pending")
        self.make_order(status="preparing", payment_status="paid", total="300.00")
        self.make_order(status="cancelled", payment_status="paid", total="999.00")
        self.make_order(status="completed", payment_status="paid", total="500.00", days_ago=2)
        res = self.client.get(reverse("staff-dashboard"))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["orders_today"], 3)
        self.assertEqual(res.data["sales_today"], "300.00")
        self.assertEqual(res.data["unpaid_today"], "220.00")
        self.assertEqual(res.data["queue"]["pending"], 1)
        self.assertEqual(res.data["queue"]["preparing"], 1)
        self.assertEqual(res.data["cancelled_today"], 1)