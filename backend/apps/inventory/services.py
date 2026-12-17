from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.menu.models import FoodItem

from .models import InventoryRecord, StockMovement


def _log(food_item, change, after, reason, actor=None, order=None):
    StockMovement.objects.create(
        food_item=food_item, change=change, quantity_after=after,
        reason=reason[:120], actor=actor, order=order,
    )


def _locked_record(food_item_id):
    """The stock record for an item (created if needed), locked until the transaction ends."""
    InventoryRecord.objects.get_or_create(food_item_id=food_item_id)
    return (
        InventoryRecord.objects.select_for_update(of=("self",))
        .select_related("food_item").get(food_item_id=food_item_id)
    )


def _sync_availability(food_item, old, new):
    """Sold out when stock hits zero. Available again when restocked from zero."""
    if new == 0 and old > 0 and food_item.is_available:
        FoodItem.objects.filter(pk=food_item.pk).update(is_available=False)
    elif old == 0 and new > 0 and not food_item.is_available:
        FoodItem.objects.filter(pk=food_item.pk).update(is_available=True)


@transaction.atomic
def consume_stock(order, requested):
    """Take stock for a new order. requested is {food_item_id: quantity}.
    This runs inside order creation, so an error here cancels the whole order."""
    ids = sorted(requested)
    records = {
        r.food_item_id: r
        for r in InventoryRecord.objects.select_for_update(of=("self",))
        .select_related("food_item")
        .filter(food_item_id__in=ids, quantity__isnull=False)
        .order_by("food_item_id")
    }
    problems = []
    for item_id, record in records.items():
        if record.quantity < requested[item_id]:
            name = record.food_item.name
            problems.append(f"Only {record.quantity} {name} left." if record.quantity else f"{name} is sold out.")
    if problems:
        raise ValidationError({"items": problems})

    for item_id, record in records.items():
        old = record.quantity
        record.quantity = old - requested[item_id]
        record.save(update_fields=["quantity", "updated_at"])
        _log(record.food_item, -requested[item_id], record.quantity, f"Order {order.reference}", order=order)
        _sync_availability(record.food_item, old, record.quantity)


@transaction.atomic
def adjust_stock(food_item_id, change, reason, actor=None, order=None):
    """Add (positive) or remove (negative) stock. Stock can never go below zero."""
    record = _locked_record(food_item_id)
    if record.quantity is None:
        raise ValidationError({"quantity": "Stock is not tracked for this item. Set a starting count first."})
    old = record.quantity
    new = old + change
    if new < 0:
        raise ValidationError({"change": f"Only {old} in stock, so you cannot remove {-change}."})
    record.quantity = new
    record.save(update_fields=["quantity", "updated_at"])
    _log(record.food_item, change, new, reason, actor, order)
    _sync_availability(record.food_item, old, new)
    return record


@transaction.atomic
def configure_stock(food_item_id, *, quantity, reorder_threshold, actor):
    """Set the exact count (a stock take), change the reorder level, or stop tracking (quantity=None)."""
    record = _locked_record(food_item_id)
    old = record.quantity
    if reorder_threshold is not None:
        record.reorder_threshold = reorder_threshold
    record.quantity = quantity
    record.save(update_fields=["quantity", "reorder_threshold", "updated_at"])

    if quantity != old:
        if quantity is None:
            _log(record.food_item, 0, None, "Stock tracking switched off", actor)
        else:
            _log(record.food_item, quantity - (old or 0), quantity,
                 "Starting stock" if old is None else "Stock count set", actor)
            if old is None:
                if quantity == 0 and record.food_item.is_available:
                    FoodItem.objects.filter(pk=food_item_id).update(is_available=False)
            else:
                _sync_availability(record.food_item, old, quantity)
    return record


def restock_for_order(order, actor):
    """Put the stock back when an order is cancelled before it was prepared."""
    totals = {}
    for line in order.items.all():
        totals[line.food_item_id] = totals.get(line.food_item_id, 0) + line.quantity
    for item_id in sorted(totals):
        if InventoryRecord.objects.filter(food_item_id=item_id, quantity__isnull=False).exists():
            adjust_stock(item_id, totals[item_id], f"Order {order.reference} cancelled", actor, order)