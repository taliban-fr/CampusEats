from rest_framework import serializers

from apps.accounts.serializers import normalize_ke_phone
from apps.delivery.models import Delivery

from .models import Order, OrderItem
from apps.payments.serializers import PaymentSerializer


# ---------- Input (what the browser may send: no prices, ever) ----------
class OrderLineInputSerializer(serializers.Serializer):
    item = serializers.IntegerField(min_value=1)
    quantity = serializers.IntegerField(min_value=1, max_value=20)
    options = serializers.ListField(
        child=serializers.IntegerField(min_value=1), required=False, default=list, max_length=20
    )
    note = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")


class OrderCreateSerializer(serializers.Serializer):
    items = OrderLineInputSerializer(many=True, allow_empty=False, max_length=30)
    fulfilment_type = serializers.ChoiceField(choices=Order.FulfilmentType.choices)
    payment_method = serializers.ChoiceField(choices=Order.PaymentMethod.choices)
    contact_phone = serializers.CharField(max_length=20, required=False, allow_blank=True)
    residence = serializers.IntegerField(required=False, allow_null=True)
    latitude = serializers.FloatField(required=False, allow_null=True, min_value=-90, max_value=90)
    longitude = serializers.FloatField(required=False, allow_null=True, min_value=-180, max_value=180)
    destination_name = serializers.CharField(max_length=120, required=False, allow_blank=True)
    room_number = serializers.CharField(max_length=30, required=False, allow_blank=True)
    delivery_instructions = serializers.CharField(max_length=255, required=False, allow_blank=True)
    idempotency_key = serializers.UUIDField(required=False, allow_null=True)

    def validate_contact_phone(self, value):
        return normalize_ke_phone(value) if value else ""


# ---------- Output ----------
class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = ["id", "food_item", "name", "unit_price", "options", "options_price",
                  "quantity", "note", "line_total"]


class DeliverySerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Delivery
        fields = ["destination_name", "room_number", "instructions", "latitude", "longitude",
                  "rider_name", "status", "status_display"]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)
    delivery = DeliverySerializer(read_only=True, allow_null=True)   # null for collection orders
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    fulfilment_display = serializers.CharField(source="get_fulfilment_type_display", read_only=True)
    payment_method_display = serializers.CharField(source="get_payment_method_display", read_only=True)
    payment_status_display = serializers.CharField(source="get_payment_status_display", read_only=True)
    payment = serializers.SerializerMethodField()

    def get_payment(self, obj):
        attempts = sorted(obj.payments.all(), key=lambda p: p.created_at, reverse=True)
        return PaymentSerializer(attempts[0]).data if attempts else None

    class Meta:
        model = Order
        fields = [
            "reference", "status", "status_display",
            "fulfilment_type", "fulfilment_display",
            "payment_method", "payment_method_display",
            "payment_status", "payment_status_display",
            "contact_phone", "subtotal", "delivery_fee", "total",
            "created_at", "items", "delivery", "payment",
        ]