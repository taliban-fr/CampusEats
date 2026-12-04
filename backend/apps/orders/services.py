import secrets
from decimal import Decimal

from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.delivery.models import CampusResidence, Delivery
from apps.menu.models import CustomizationOption, FoodItem

from .models import Order, OrderItem

REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"   # no I, O, 0 or 1: easy to read aloud


def generate_reference():
    stamp = timezone.localdate().strftime("%y%m%d")
    for _ in range(10):
        code = "".join(secrets.choice(REFERENCE_ALPHABET) for _ in range(4))
        reference = f"CE-{stamp}-{code}"
        if not Order.objects.filter(reference=reference).exists():
            return reference
    raise RuntimeError("Could not generate a unique order reference.")


def create_order(user, data):
    """Create an order from validated input. Returns (order, created).

    created is False when the same idempotency key was already used by this customer,
    in which case the existing order is returned instead of a duplicate.
    """
    key = data.get("idempotency_key")
    if key:
        existing = Order.objects.filter(customer=user, idempotency_key=key).first()
        if existing:
            return existing, False
    try:
        with transaction.atomic():
            return _build_order(user, data), True
    except IntegrityError:
        # Two identical requests raced each other. The unique constraint kept only one.
        if key:
            existing = Order.objects.filter(customer=user, idempotency_key=key).first()
            if existing:
                return existing, False
        raise


def _build_order(user, data):
    fulfilment = data["fulfilment_type"]
    payment_method = data["payment_method"]

    if fulfilment == Order.FulfilmentType.DELIVERY and payment_method == Order.PaymentMethod.CASH:
        raise ValidationError(
            {"payment_method": "Cash is only available for collection orders. Please pay by M-Pesa for delivery."}
        )

    profile = getattr(user, "profile", None)
    contact_phone = data.get("contact_phone") or getattr(profile, "phone", "")
    if not contact_phone:
        raise ValidationError({"contact_phone": "A phone number is required."})

    # ---- Load items and options from the database (never trust the browser) ----
    lines = data["items"]
    foods = {
        f.id: f
        for f in FoodItem.objects.select_related("category").filter(id__in={l["item"] for l in lines})
    }
    option_ids = {oid for l in lines for oid in l.get("options", [])}
    options = {o.id: o for o in CustomizationOption.objects.filter(id__in=option_ids)}

    problems, prepared = [], []
    for line in lines:
        food = foods.get(line["item"])
        if food is None or not food.category.is_active:
            problems.append("One of the items in your cart no longer exists.")
            continue
        if not food.is_available:
            problems.append(f"{food.name} is currently unavailable.")
            continue

        chosen = []
        for option_id in dict.fromkeys(line.get("options", [])):     # remove duplicates, keep order
            option = options.get(option_id)
            if option is None or option.food_item_id != food.id or not option.is_available:
                problems.append(f"An extra chosen for {food.name} is not available.")
                break
            chosen.append(option)
        else:
            prepared.append((food, chosen, line))

    if problems:
        raise ValidationError({"items": problems})

    # ---- Prices: calculated here, from current database values ----
    subtotal = Decimal("0.00")
    order_items = []
    for food, chosen, line in prepared:
        options_price = sum((o.extra_price for o in chosen), Decimal("0.00"))
        quantity = line["quantity"]
        line_total = (food.price + options_price) * quantity
        subtotal += line_total
        order_items.append(OrderItem(
            food_item=food,
            name=food.name,
            unit_price=food.price,
            options=[{"id": o.id, "name": o.name, "extra_price": str(o.extra_price)} for o in chosen],
            options_price=options_price,
            quantity=quantity,
            note=(line.get("note") or "").strip(),
            line_total=line_total,
        ))

    delivery_fee = Decimal("0.00")      # free delivery in Version 1
    total = subtotal + delivery_fee

    # ---- Delivery details ----
    residence, room = None, ""
    if fulfilment == Order.FulfilmentType.DELIVERY:
        residence = CampusResidence.objects.filter(pk=data.get("residence"), is_active=True).first()
        room = (data.get("room_number") or "").strip()
        errors = {}
        if residence is None:
            errors["residence"] = "Choose one of the approved campus residences."
        if not room:
            errors["room_number"] = "Room number is required for delivery."
        if errors:
            raise ValidationError(errors)

    # ---- Save everything (we are inside transaction.atomic) ----
    order = Order.objects.create(
        reference=generate_reference(),
        customer=user,
        fulfilment_type=fulfilment,
        payment_method=payment_method,
        contact_phone=contact_phone,
        subtotal=subtotal,
        delivery_fee=delivery_fee,
        total=total,
        idempotency_key=data.get("idempotency_key"),
    )
    for order_item in order_items:
        order_item.order = order
    OrderItem.objects.bulk_create(order_items)

    if residence:
        Delivery.objects.create(
            order=order,
            residence=residence,
            destination_name=residence.name,
            room_number=room,
            instructions=(data.get("delivery_instructions") or "").strip(),
        )
    return order