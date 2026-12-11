from rest_framework import serializers

from apps.accounts.serializers import normalize_ke_phone

from .models import Payment


class InitiateSerializer(serializers.Serializer):
    order = serializers.CharField(max_length=20)                  # the order reference
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True)

    def validate_phone(self, value):
        return normalize_ke_phone(value) if value else ""


class PaymentSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    order_payment_status = serializers.CharField(source="order.payment_status", read_only=True)

    class Meta:
        model = Payment
        fields = ["id", "method", "status", "status_display", "amount", "mpesa_receipt",
                  "result_desc", "created_at", "completed_at", "order_payment_status"]