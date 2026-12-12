import logging
from datetime import timedelta
from decimal import ROUND_CEILING, Decimal

from django.conf import settings
from django.core.cache import cache
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.accounts.serializers import normalize_ke_phone
from apps.orders.models import Order, OrderEvent

from . import mpesa
from .models import Payment

logger = logging.getLogger(__name__)

PENDING_TTL = timedelta(minutes=3)      # an M-Pesa prompt is only valid for about a minute
CANCELLED_CODES = {1032}                # "request cancelled by user"


class PaymentGatewayError(Exception):
    """M-Pesa could not be reached or rejected the request."""


def callback_url():
    base = settings.MPESA_CALLBACK_BASE_URL.rstrip("/")
    return f"{base}/api/v1/payments/callback/{settings.MPESA_CALLBACK_TOKEN}/"


def status_for_code(code):
    return Payment.Status.CANCELLED if code in CANCELLED_CODES else Payment.Status.FAILED


def initiate_mpesa_payment(order, phone=None):
    """Send an STK push for an order. Returns (payment, created)."""
    if order.payment_method != Order.PaymentMethod.MPESA:
        raise ValidationError({"order": "This order is not an M-Pesa order."})
    if order.status == Order.Status.CANCELLED:
        raise ValidationError({"order": "This order was cancelled."})

    phone = normalize_ke_phone(phone) if phone else order.contact_phone
    amount = order.total.to_integral_value(rounding=ROUND_CEILING)     # M-Pesa takes whole shillings
    if amount < 1:
        raise ValidationError({"order": "There is nothing to pay for this order."})

    with transaction.atomic():
        order = Order.objects.select_for_update().get(pk=order.pk)     # one attempt at a time
        if order.payment_status == Order.PaymentStatus.PAID:
            raise ValidationError({"order": "This order has already been paid."})

        recent = timezone.now() - PENDING_TTL
        pending = order.payments.filter(status=Payment.Status.PENDING, created_at__gte=recent).first()
        if pending and pending.phone == phone:
            return pending, False

        order.payments.filter(status=Payment.Status.PENDING).update(      # abandon stale attempts
            status=Payment.Status.FAILED, result_desc="Expired", completed_at=timezone.now()
        )
        payment = Payment.objects.create(
            order=order, method=Payment.Method.MPESA, amount=amount, phone=phone
        )

    # The network call happens outside the database transaction
    try:
        data = mpesa.stk_push(
            phone=phone,
            amount=int(amount),
            reference=order.reference.replace("-", ""),       # 12 characters, as Daraja allows
            description="CampusEats",
            callback_url=callback_url(),
        )
    except mpesa.MpesaError as exc:
        logger.warning("STK push failed for %s: %s", order.reference, exc)
        payment.status = Payment.Status.FAILED
        payment.result_desc = str(exc)[:255]
        payment.completed_at = timezone.now()
        payment.save(update_fields=["status", "result_desc", "completed_at", "updated_at"])
        raise PaymentGatewayError(str(exc)) from exc

    payment.merchant_request_id = data.get("MerchantRequestID", "")
    payment.checkout_request_id = data.get("CheckoutRequestID")
    payment.save(update_fields=["merchant_request_id", "checkout_request_id", "updated_at"])
    return payment, True


@transaction.atomic
def apply_result(payment, *, status, result_code=None, desc="", receipt="", raw=None):
    """Record the outcome of a payment. Safe to call repeatedly with the same result."""
    payment = Payment.objects.select_for_update().get(pk=payment.pk)
    order = Order.objects.select_for_update().get(pk=payment.order_id)

    if payment.status == Payment.Status.SUCCESS:
        return payment                                   # duplicate: already done
    if status != Payment.Status.SUCCESS and payment.status != Payment.Status.PENDING:
        return payment                                   # a failure never overrides a final state

    payment.status = status
    payment.result_code = result_code
    payment.result_desc = (desc or "")[:255]
    if receipt:
        payment.mpesa_receipt = receipt
    if raw is not None:
        payment.raw_callback = raw
    payment.completed_at = timezone.now()
    payment.save()

    if status == Payment.Status.SUCCESS:
        order.payment_status = Order.PaymentStatus.PAID
    elif order.payment_status != Order.PaymentStatus.PAID:
        order.payment_status = Order.PaymentStatus.FAILED
    order.save(update_fields=["payment_status", "updated_at"])
    return payment


def handle_callback(body):
    """Process the JSON Safaricom posts to our callback URL."""
    callback = ((body or {}).get("Body") or {}).get("stkCallback") or {}
    checkout_id = callback.get("CheckoutRequestID")
    payment = Payment.objects.filter(checkout_request_id=checkout_id).first() if checkout_id else None
    if payment is None:
        logger.warning("M-Pesa callback for an unknown request: %s", checkout_id)
        return None

    try:
        code = int(callback.get("ResultCode"))
    except (TypeError, ValueError):
        logger.warning("M-Pesa callback without a valid result code: %s", checkout_id)
        return None
    desc = callback.get("ResultDesc", "")

    if code != 0:
        return apply_result(payment, status=status_for_code(code), result_code=code, desc=desc, raw=body)

    items = (callback.get("CallbackMetadata") or {}).get("Item") or []
    meta = {item.get("Name"): item.get("Value") for item in items}
    paid = Decimal(str(meta.get("Amount", "0")))
    if paid < payment.amount:
        logger.error("M-Pesa paid %s but %s was expected (payment %s)", paid, payment.amount, payment.pk)
        return payment                                   # left pending for a person to investigate
    return apply_result(
        payment, status=Payment.Status.SUCCESS, result_code=0, desc=desc,
        receipt=str(meta.get("MpesaReceiptNumber", "")), raw=body,
    )


def refresh_payment(payment):
    """Ask M-Pesa about a pending payment. Used when the callback has not (yet) arrived."""
    if payment.status != Payment.Status.PENDING or not payment.checkout_request_id:
        return payment
    if not cache.add(f"mpesa-query-{payment.pk}", 1, 5):     # at most one query every 5 seconds
        return payment

    try:
        outcome, code, desc = mpesa.stk_query(payment.checkout_request_id)
    except mpesa.MpesaError:
        outcome, code, desc = "pending", None, ""

    if outcome == "success":
        return apply_result(payment, status=Payment.Status.SUCCESS, result_code=0, desc=desc)
    if outcome == "failed":
        return apply_result(payment, status=status_for_code(code), result_code=code, desc=desc)
    if timezone.now() - payment.created_at > PENDING_TTL:
        return apply_result(
            payment, status=Payment.Status.FAILED, desc="No response from M-Pesa. Please try again."
        )
    return payment

@transaction.atomic
def record_cash_payment(order, actor):
    """Staff received cash for a cash order."""
    order = Order.objects.select_for_update().get(pk=order.pk)
    if order.payment_method != Order.PaymentMethod.CASH:
        raise ValidationError({
            "payment": "Only cash orders can be marked as paid by staff. M-Pesa payments are confirmed by M-Pesa."
        })
    if order.status == Order.Status.CANCELLED:
        raise ValidationError({"payment": "This order was cancelled."})
    if order.payment_status == Order.PaymentStatus.PAID:
        raise ValidationError({"payment": "This order is already paid."})

    Payment.objects.create(
        order=order, method=Payment.Method.CASH, status=Payment.Status.SUCCESS,
        amount=order.total, completed_at=timezone.now(),
        result_desc=f"Cash received (recorded by {actor.get_username()})",
    )
    order.payment_status = Order.PaymentStatus.PAID
    order.save(update_fields=["payment_status", "updated_at"])
    OrderEvent.objects.create(order=order, actor=actor, message=f"Cash payment of KSh {order.total} recorded")
    return order