from rest_framework import serializers

from apps.orders import workflow
from apps.orders.models import Order, OrderEvent
from apps.orders.serializers import OrderSerializer


class EventSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model = OrderEvent
        fields = ["message", "actor_name", "created_at"]

    def get_actor_name(self, obj):
        if obj.actor is None:
            return "System"
        return obj.actor.get_full_name() or obj.actor.get_username()


class StaffOrderSerializer(OrderSerializer):
    """The customer's view of an order, plus what staff need."""
    customer_name = serializers.SerializerMethodField()
    customer_email = serializers.CharField(source="customer.email", read_only=True)
    actions = serializers.SerializerMethodField()
    can_mark_paid = serializers.SerializerMethodField()
    refund_due = serializers.SerializerMethodField()

    class Meta(OrderSerializer.Meta):
        fields = OrderSerializer.Meta.fields + [
            "customer_name", "customer_email", "actions", "can_mark_paid", "refund_due",
        ]

    def get_customer_name(self, obj):
        return obj.customer.get_full_name() or obj.customer.email

    def get_actions(self, obj):
        return workflow.available_actions(obj)

    def get_can_mark_paid(self, obj):
        return (
            obj.payment_method == Order.PaymentMethod.CASH
            and obj.payment_status != Order.PaymentStatus.PAID
            and obj.status != Order.Status.CANCELLED
        )

    def get_refund_due(self, obj):
        return obj.status == Order.Status.CANCELLED and obj.payment_status == Order.PaymentStatus.PAID


class StaffOrderDetailSerializer(StaffOrderSerializer):
    events = EventSerializer(many=True, read_only=True)

    class Meta(StaffOrderSerializer.Meta):
        fields = StaffOrderSerializer.Meta.fields + ["events"]