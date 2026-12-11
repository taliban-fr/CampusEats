from decimal import Decimal
from unittest import mock

from django.core.cache import cache
from django.test import override_settings
from django.urls import reverse
from rest_framework.test import APIClient, APITestCase

from apps.accounts.models import CustomerProfile, User
from apps.orders.models import Order

from . import mpesa
from .models import Payment

PASSWORD = "Campus!Eats2026"
TOKEN = "test-callback-token"


def stk_ok(checkout="ws_CO_TEST_1"):
    return {
        "MerchantRequestID": "MR-1", "CheckoutRequestID": checkout,
        "ResponseCode": "0", "ResponseDescription": "Success", "CustomerMessage": "Success",
    }


def callback_body(checkout="ws_CO_TEST_1", code=0, amount=220, receipt="NLJ7RT61SV"):
    stk = {
        "MerchantRequestID": "MR-1", "CheckoutRequestID": checkout, "ResultCode": code,
        "ResultDesc": "The service request is processed successfully." if code == 0 else "Request cancelled by user",
    }
    if code == 0:
        stk["CallbackMetadata"] = {"Item": [
            {"Name": "Amount", "Value": amount},
            {"Name": "MpesaReceiptNumber", "Value": receipt},
            {"Name": "TransactionDate", "Value": 20261211101500},
            {"Name": "PhoneNumber", "Value": 254712345678},
        ]}
    return {"Body": {"stkCallback": stk}}


@override_settings(MPESA_CALLBACK_TOKEN=TOKEN, MPESA_CALLBACK_BASE_URL="https://example.test")
class PaymentTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(username="m@example.com", email="m@example.com", password=PASSWORD)
        CustomerProfile.objects.create(user=self.user, phone="254712345678")
        self.other = User.objects.create_user(username="n@example.com", email="n@example.com", password=PASSWORD)
        self.order = self.make_order(self.user, "CE-261211-AAAA")
        self.client.force_authenticate(self.user)
        self.anon = APIClient()

    def make_order(self, user, reference, method="mpesa", total="220.00"):
        return Order.objects.create(
            reference=reference, customer=user, fulfilment_type="collection",
            payment_method=method, contact_phone="254712345678",
            subtotal=Decimal(total), delivery_fee=Decimal("0.00"), total=Decimal(total),
        )

    def initiate(self, order=None, **extra):
        ref = (order or self.order).reference
        return self.client.post(reverse("payments-initiate"), {"order": ref, **extra}, format="json")

    def start(self):
        with mock.patch("apps.payments.mpesa.stk_push", return_value=stk_ok()):
            self.initiate()
        return Payment.objects.get(checkout_request_id="ws_CO_TEST_1")

    def callback(self, body, token=TOKEN):
        return self.anon.post(reverse("payments-callback", kwargs={"token": token}), body, format="json")

    # ---------- starting a payment ----------
    def test_initiate_creates_a_pending_payment(self):
        with mock.patch("apps.payments.mpesa.stk_push", return_value=stk_ok()) as push:
            res = self.initiate()
        self.assertEqual(res.status_code, 201)
        payment = Payment.objects.get()
        self.assertEqual(payment.status, Payment.Status.PENDING)
        self.assertEqual(payment.checkout_request_id, "ws_CO_TEST_1")
        self.assertEqual(payment.amount, Decimal("220"))
        kwargs = push.call_args.kwargs
        self.assertEqual(kwargs["phone"], "254712345678")
        self.assertEqual(kwargs["amount"], 220)
        self.assertEqual(kwargs["reference"], "CE261211AAAA")
        self.assertTrue(kwargs["callback_url"].endswith(f"/api/v1/payments/callback/{TOKEN}/"))

    def test_second_initiate_returns_the_pending_attempt(self):
        with mock.patch("apps.payments.mpesa.stk_push", return_value=stk_ok()) as push:
            first = self.initiate()
            second = self.initiate()
        self.assertEqual((first.status_code, second.status_code), (201, 200))
        self.assertEqual(first.data["id"], second.data["id"])
        self.assertEqual(push.call_count, 1)
        self.assertEqual(Payment.objects.count(), 1)

    def test_cash_orders_cannot_start_an_mpesa_payment(self):
        cash = self.make_order(self.user, "CE-261211-BBBB", method="cash")
        self.assertEqual(self.initiate(order=cash).status_code, 400)

    def test_paid_orders_cannot_be_paid_again(self):
        Order.objects.filter(pk=self.order.pk).update(payment_status="paid")
        self.assertEqual(self.initiate().status_code, 400)

    def test_other_customers_orders_are_hidden(self):
        theirs = self.make_order(self.other, "CE-261211-CCCC")
        self.assertEqual(self.initiate(order=theirs).status_code, 404)

    def test_gateway_failure_marks_the_attempt_failed(self):
        with mock.patch("apps.payments.mpesa.stk_push", side_effect=mpesa.MpesaError("down")):
            res = self.initiate()
        self.assertEqual(res.status_code, 502)
        self.assertEqual(Payment.objects.get().status, Payment.Status.FAILED)
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, "unpaid")       # nothing was ever attempted

    # ---------- the callback ----------
    def test_successful_callback_marks_payment_and_order_paid(self):
        payment = self.start()
        self.assertEqual(self.callback(callback_body()).status_code, 200)
        payment.refresh_from_db()
        self.order.refresh_from_db()
        self.assertEqual(payment.status, Payment.Status.SUCCESS)
        self.assertEqual(payment.mpesa_receipt, "NLJ7RT61SV")
        self.assertEqual(self.order.payment_status, "paid")

    def test_duplicate_callback_is_harmless(self):
        payment = self.start()
        self.assertEqual(self.callback(callback_body()).status_code, 200)
        self.assertEqual(self.callback(callback_body()).status_code, 200)
        payment.refresh_from_db()
        self.assertEqual(payment.status, Payment.Status.SUCCESS)
        self.assertEqual(Payment.objects.count(), 1)

    def test_callback_with_the_wrong_token_is_rejected(self):
        payment = self.start()
        self.assertEqual(self.callback(callback_body(), token="wrong").status_code, 404)
        payment.refresh_from_db()
        self.assertEqual(payment.status, Payment.Status.PENDING)

    def test_callback_for_an_unknown_request_changes_nothing(self):
        self.start()
        self.assertEqual(self.callback(callback_body(checkout="ws_unknown")).status_code, 200)
        self.order.refresh_from_db()
        self.assertEqual(self.order.payment_status, "unpaid")

    def test_amount_below_the_order_total_is_not_accepted(self):
        payment = self.start()
        self.callback(callback_body(amount=1))
        payment.refresh_from_db()
        self.order.refresh_from_db()
        self.assertEqual(payment.status, Payment.Status.PENDING)
        self.assertEqual(self.order.payment_status, "unpaid")

    def test_cancelled_payment_can_be_retried(self):
        payment = self.start()
        self.callback(callback_body(code=1032))
        payment.refresh_from_db()
        self.order.refresh_from_db()
        self.assertEqual(payment.status, Payment.Status.CANCELLED)
        self.assertEqual(self.order.payment_status, "failed")
        with mock.patch("apps.payments.mpesa.stk_push", return_value=stk_ok("ws_CO_TEST_2")):
            res = self.initiate()
        self.assertEqual(res.status_code, 201)
        self.assertEqual(Payment.objects.count(), 2)

    def test_a_late_success_still_counts(self):
        payment = Payment.objects.create(
            order=self.order, method="mpesa", status="failed", amount=Decimal("220"),
            phone="254712345678", checkout_request_id="ws_late",
        )
        self.callback(callback_body(checkout="ws_late", receipt="LATE123456"))
        payment.refresh_from_db()
        self.order.refresh_from_db()
        self.assertEqual(payment.status, Payment.Status.SUCCESS)
        self.assertEqual(self.order.payment_status, "paid")

    # ---------- the status check ----------
    def test_status_endpoint_asks_mpesa_when_no_callback_arrived(self):
        payment = self.start()
        with mock.patch("apps.payments.mpesa.stk_query", return_value=("success", 0, "done")):
            res = self.client.get(reverse("payments-status", kwargs={"pk": payment.pk}))
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["status"], "success")
        self.assertEqual(res.data["order_payment_status"], "paid")

    def test_status_endpoint_is_private(self):
        payment = self.start()
        self.client.force_authenticate(self.other)
        res = self.client.get(reverse("payments-status", kwargs={"pk": payment.pk}))
        self.assertEqual(res.status_code, 404)

    def test_order_api_shows_the_latest_payment(self):
        self.start()
        res = self.client.get(reverse("order-detail", kwargs={"reference": self.order.reference}))
        self.assertEqual(res.data["payment"]["status"], "pending")
        fresh = self.make_order(self.user, "CE-261211-DDDD")
        res = self.client.get(reverse("order-detail", kwargs={"reference": fresh.reference}))
        self.assertIsNone(res.data["payment"])