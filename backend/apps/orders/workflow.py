from django.conf import settings
from django.db import transaction
from rest_framework.exceptions import ValidationError

from .models import Order, OrderEvent
from apps.inventory import services as inventory

# The only moves that exist. Anything else is refused.
TRANSITIONS = {
    "pending": ["confirmed", "cancelled"],
    "confirmed": ["preparing", "cancelled"],
    "preparing": ["ready"],
    "ready": ["completed"],
    "completed": [],
    "cancelled": [],
}

LABELS = {
    "confirmed": "Confirm order",
    "preparing": "Start preparing",
    "ready": "Mark ready",
    "completed": "Mark completed",
    "cancelled": "Cancel order",
}


def blocked_reason(order, new_status):
    """Why this order cannot move to new_status right now ("" means it can)."""
    unpaid = order.payment_status != Order.PaymentStatus.PAID
    if new_status == "confirmed":
        needs_payment = getattr(settings, "REQUIRE_MPESA_PAYMENT_BEFORE_CONFIRM", True)
        if needs_payment and order.payment_method == Order.PaymentMethod.MPESA and unpaid:
            return "Waiting for the customer's M-Pesa payment."
    if new_status == "completed":
        if unpaid:
            return "Record the payment first (cash received, or M-Pesa paid)."
        delivery = getattr(order, "delivery", None)
        if delivery is not None and delivery.status != "delivered":
            return "Mark the delivery as delivered first."
    return ""

def available_actions(order):
    """The buttons staff should see for this order, with a reason when one is blocked."""
    actions = []
    for status in TRANSITIONS[order.status]:
        reason = blocked_reason(order, status)
        actions.append({
            "status": status, "label": LABELS[status],
            "allowed": not reason, "reason": reason,
        })
    return actions


@transaction.atomic
def change_status(order, new_status, actor):
    order = Order.objects.select_for_update().get(pk=order.pk)      # no two staff clash
    if new_status not in TRANSITIONS:
        raise ValidationError({"status": "Unknown status."})
    if new_status not in TRANSITIONS[order.status]:
        raise ValidationError({
            "status": f"An order that is {order.get_status_display().lower()} cannot be changed to {new_status}."
        })
    reason = blocked_reason(order, new_status)
    if reason:
        raise ValidationError({"status": reason})

    previous = order.get_status_display()
    order.status = new_status
    order.save(update_fields=["status", "updated_at"])
    OrderEvent.objects.create(
        order=order, actor=actor,
        message=f"Status changed: {previous} to {order.get_status_display()}",
    )
    if new_status == "cancelled":
        inventory.restock_for_order(order, actor)
    return order