from datetime import timedelta
from decimal import Decimal

from django.core.cache import cache
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.models import User
from apps.orders.models import Order, OrderEvent
from apps.payments.models import Payment
from apps.delivery.models import Delivery, Rider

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

class StaffDeliveryTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.staff = User.objects.create_user(
            username="d@example.com", email="d@example.com", password=PASSWORD, role="staff")
        self.customer = User.objects.create_user(
            username="dc@example.com", email="dc@example.com", password=PASSWORD)
        self.peter = Rider.objects.create(name="Peter Kamau", phone="254700111222")
        self.mary = Rider.objects.create(name="Mary Wanjiru", phone="254700333444")
        self.order = Order.objects.create(
            reference="CE-261212-D001", customer=self.customer, fulfilment_type="delivery",
            payment_method="mpesa", payment_status="paid", status="confirmed",
            contact_phone="254712345678", subtotal=Decimal("220.00"),
            delivery_fee=Decimal("0.00"), total=Decimal("220.00"),
        )
        self.delivery = Delivery.objects.create(
            order=self.order, destination_name="Residence A", room_number="B12")
        self.client.force_authenticate(self.staff)

    def url(self, name, order=None):
        return reverse(name, kwargs={"reference": (order or self.order).reference})

    def assign(self, rider_id, order=None):
        return self.client.post(self.url("staff-order-assign-rider", order), {"rider": rider_id}, format="json")

    def move_delivery(self, status):
        return self.client.post(self.url("staff-order-delivery-status"), {"status": status}, format="json")

    def set_order(self, **fields):
        Order.objects.filter(pk=self.order.pk).update(**fields)

    def test_riders_list_shows_active_riders_to_staff_only(self):
        Rider.objects.create(name="Retired Rider", is_active=False)
        res = self.client.get(reverse("staff-rider-list"))
        self.assertEqual(sorted(r["name"] for r in res.data), ["Mary Wanjiru", "Peter Kamau"])
        self.client.force_authenticate(self.customer)
        self.assertEqual(self.client.get(reverse("staff-rider-list")).status_code, 403)

    def test_no_rider_before_the_order_is_confirmed(self):
        self.set_order(status="pending")
        res = self.assign(self.peter.id)
        self.assertEqual(res.status_code, 400)
        self.assertIn("rider", res.data)

    def test_assigning_and_changing_a_rider(self):
        res = self.assign(self.peter.id)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["delivery"]["status"], "rider_assigned")
        self.assertEqual(res.data["rider"]["name"], "Peter Kamau")
        res = self.assign(self.mary.id)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["delivery"]["rider_name"], "Mary Wanjiru")
        self.assertEqual(res.data["delivery"]["status"], "rider_assigned")
        messages = [e["message"] for e in res.data["events"]]
        self.assertIn("Rider assigned: Peter Kamau", messages)
        self.assertIn("Rider changed: Mary Wanjiru", messages)

    def test_inactive_or_unknown_riders_are_rejected(self):
        Rider.objects.filter(pk=self.peter.pk).update(is_active=False)
        self.assertEqual(self.assign(self.peter.id).status_code, 400)
        self.assertEqual(self.assign(9999).status_code, 400)

    def test_collection_orders_have_no_delivery(self):
        collection = Order.objects.create(
            reference="CE-261212-D002", customer=self.customer, fulfilment_type="collection",
            payment_method="cash", contact_phone="254712345678", subtotal=Decimal("100.00"),
            delivery_fee=Decimal("0.00"), total=Decimal("100.00"),
        )
        res = self.assign(self.peter.id, order=collection)
        self.assertEqual(res.status_code, 400)
        self.assertIn("delivery", res.data)

    def test_delivery_stages_run_in_order_once_the_food_is_ready(self):
        self.assign(self.peter.id)
        res = self.move_delivery("picked_up")
        self.assertEqual(res.status_code, 400)                      # food not ready yet
        self.assertIn("ready", str(res.data).lower())
        self.set_order(status="ready")
        self.assertEqual(self.move_delivery("delivered").status_code, 400)       # cannot skip steps
        self.assertEqual(self.move_delivery("picked_up").status_code, 200)
        self.assertEqual(self.move_delivery("out_for_delivery").status_code, 200)
        res = self.move_delivery("delivered")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["delivery"]["status"], "delivered")
        self.delivery.refresh_from_db()
        self.assertIsNotNone(self.delivery.picked_up_at)
        self.assertIsNotNone(self.delivery.delivered_at)

    def test_rider_cannot_be_changed_after_pickup(self):
        self.assign(self.peter.id)
        self.set_order(status="ready")
        self.assertEqual(self.move_delivery("picked_up").status_code, 200)
        self.assertEqual(self.assign(self.mary.id).status_code, 400)

    def test_order_cannot_complete_until_the_delivery_is_delivered(self):
        self.set_order(status="ready")
        Delivery.objects.filter(pk=self.delivery.pk).update(status="out_for_delivery")
        url = self.url("staff-order-transition")
        self.assertEqual(self.client.post(url, {"status": "completed"}, format="json").status_code, 400)
        Delivery.objects.filter(pk=self.delivery.pk).update(status="delivered")
        self.assertEqual(self.client.post(url, {"status": "completed"}, format="json").status_code, 200)

    def test_orders_can_be_filtered_by_delivery_status(self):
        params = {"fulfilment_type": "delivery", "delivery_status": "awaiting_assignment"}
        res = self.client.get(reverse("staff-order-list"), params)
        self.assertEqual([o["reference"] for o in res.data], [self.order.reference])
        params["delivery_status"] = "rider_assigned"
        self.assertEqual(self.client.get(reverse("staff-order-list"), params).data, [])

    def test_customer_sees_the_rider_name_but_not_the_phone(self):
        self.assign(self.peter.id)
        self.client.force_authenticate(self.customer)
        res = self.client.get(reverse("order-detail", kwargs={"reference": self.order.reference}))
        self.assertEqual(res.data["delivery"]["rider_name"], "Peter Kamau")
        self.assertNotIn("254700111222", str(res.data))

    def test_dashboard_counts_deliveries_needing_a_rider(self):
        res = self.client.get(reverse("staff-dashboard"))
        self.assertEqual(res.data["needs_rider"], 1)
        self.assign(self.peter.id)
        self.assertEqual(self.client.get(reverse("staff-dashboard")).data["needs_rider"], 0)