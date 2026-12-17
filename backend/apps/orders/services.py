import secrets
from decimal import Decimal

from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.delivery.areas import delivery_area, point_in_area
from apps.delivery.models import CampusResidence, Delivery
from apps.menu.models import CustomizationOption, FoodItem

from .models import Order, OrderItem
from apps.inventory import services as inventory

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


def _six_places(value):
    return Decimal(str(round(float(value), 6))).quantize(Decimal("0.000001"))


def _resolve_destination(data):
    """Work out where a delivery order is going. Returns the fields for a Delivery row."""
    room = (data.get("room_number") or "").strip()
    instructions = (data.get("delivery_instructions") or "").strip()

    # Option 1: an approved residence
    if data.get("residence"):
        residence = CampusResidence.objects.filter(pk=data["residence"], is_active=True).first()
        errors = {}
        if residence is None:
            errors["residence"] = "Choose one of the approved campus residences."
        if not room:
            errors["room_number"] = "Room number is required for delivery to a residence."
        if errors:
            raise ValidationError(errors)
        return {
            "residence": residence,
            "destination_name": residence.name,          # copied: later edits never change old orders
            "latitude": residence.latitude,
            "longitude": residence.longitude,
            "room_number": room,
            "instructions": instructions,
        }

    # Option 2: a pin dropped on the map
    latitude, longitude = data.get("latitude"), data.get("longitude")
    if latitude is not None and longitude is not None:
        errors = {}
        name = (data.get("destination_name") or "").strip()
        if not name:
            errors["destination_name"] = "Tell the rider where this is (for example a building or place name)."
        if not point_in_area(delivery_area(), latitude, longitude):
            errors["latitude"] = "That pin is outside our delivery area. Please move it inside the dashed line."
        if errors:
            raise ValidationError(errors)
        return {
            "residence": None,
            "destination_name": name,
            "latitude": _six_places(latitude),
            "longitude": _six_places(longitude),
            "room_number": room,
            "instructions": instructions,
        }

    raise ValidationError({"residence": "Choose a residence or drop a pin inside the delivery area."})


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

    # ---- Delivery destination (residence or map pin) ----
    destination = None
    if fulfilment == Order.FulfilmentType.DELIVERY:
        destination = _resolve_destination(data)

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
    requested = {}
    for food, _chosen, line in prepared:
        requested[food.id] = requested.get(food.id, 0) + line["quantity"]
    inventory.consume_stock(order, requested)       # raises if there isn't enough, cancelling the order

    if destination:
        Delivery.objects.create(order=order, **destination)
    return order