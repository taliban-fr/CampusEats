from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.orders.models import Order, OrderEvent

from .models import Delivery, Rider

# Moves after a rider is assigned (assigning the rider is its own step)
TRANSITIONS = {
    "awaiting_assignment": [],
    "rider_assigned": ["picked_up"],
    "picked_up": ["out_for_delivery"],
    "out_for_delivery": ["delivered"],
    "delivered": [],
}

LABELS = {
    "picked_up": "Rider picked up the order",
    "out_for_delivery": "Out for delivery",
    "delivered": "Mark as delivered",
}


def assignment_state(delivery):
    """Can a rider be assigned or changed right now? Returns {"allowed", "reason"}."""
    order = delivery.order
    if order.status in (Order.Status.CANCELLED, Order.Status.COMPLETED):
        return {"allowed": False, "reason": "This order is finished."}
    if order.status == Order.Status.PENDING:
        return {"allowed": False, "reason": "Confirm the order before assigning a rider."}
    if delivery.status not in ("awaiting_assignment", "rider_assigned"):
        return {"allowed": False, "reason": "The rider is already on the way."}
    return {"allowed": True, "reason": ""}


def blocked_reason(delivery, new_status):
    order = delivery.order
    if order.status == Order.Status.CANCELLED:
        return "This order was cancelled."
    if new_status == "picked_up" and order.status != Order.Status.READY:
        return "The food isn't marked ready yet."
    return ""


def available_actions(delivery):
    actions = []
    for status in TRANSITIONS[delivery.status]:
        reason = blocked_reason(delivery, status)
        actions.append({"status": status, "label": LABELS[status], "allowed": not reason, "reason": reason})
    return actions


@transaction.atomic
def assign_rider(delivery, rider_id, actor):
    delivery = Delivery.objects.select_for_update().get(pk=delivery.pk)
    state = assignment_state(delivery)
    if not state["allowed"]:
        raise ValidationError({"rider": state["reason"]})
    rider = Rider.objects.filter(pk=rider_id, is_active=True).first()
    if rider is None:
        raise ValidationError({"rider": "Choose an active rider."})

    first_time = delivery.status == Delivery.Status.AWAITING_ASSIGNMENT
    delivery.rider = rider
    delivery.rider_name = rider.name
    if first_time:
        delivery.status = Delivery.Status.RIDER_ASSIGNED
        delivery.assigned_at = timezone.now()
    delivery.save()
    OrderEvent.objects.create(
        order=delivery.order, actor=actor,
        message=f"Rider {'assigned' if first_time else 'changed'}: {rider.name}",
    )
    return delivery


@transaction.atomic
def change_delivery_status(delivery, new_status, actor):
    delivery = Delivery.objects.select_for_update().get(pk=delivery.pk)
    if new_status not in LABELS:
        raise ValidationError({"status": "Choose picked_up, out_for_delivery or delivered."})
    if new_status not in TRANSITIONS[delivery.status]:
        raise ValidationError({
            "status": f"The delivery is {delivery.get_status_display().lower()} and cannot move to {new_status} yet."
        })
    reason = blocked_reason(delivery, new_status)
    if reason:
        raise ValidationError({"status": reason})

    previous = delivery.get_status_display()
    delivery.status = new_status
    now = timezone.now()
    if new_status == "picked_up":
        delivery.picked_up_at = now
    if new_status == "delivered":
        delivery.delivered_at = now
    delivery.save()
    OrderEvent.objects.create(
        order=delivery.order, actor=actor,
        message=f"Delivery: {previous} to {delivery.get_status_display()}",
    )
    return delivery