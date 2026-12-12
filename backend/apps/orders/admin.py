from django.contrib import admin

from apps.delivery.models import Delivery

from .models import Order, OrderItem

# Register your models here.

class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    can_delete = False
    readonly_fields = ("food_item", "name", "unit_price", "options", "options_price", "quantity", "note", "line_total")

    def has_add_permission(self, request, obj=None):
        return False


class DeliveryInline(admin.StackedInline):
    model = Delivery
    extra = 0
    can_delete = False
    readonly_fields = ("residence", "destination_name", "latitude", "longitude", "room_number",
                       "instructions", "status", "rider", "rider_name",
                       "assigned_at", "picked_up_at", "delivered_at")


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("reference", "customer", "fulfilment_type", "status", "payment_method",
                    "payment_status", "total", "created_at")
    list_filter = ("status", "fulfilment_type", "payment_method", "payment_status")
    search_fields = ("reference", "customer__email", "contact_phone")
    readonly_fields = ("reference", "customer", "fulfilment_type", "payment_method", "contact_phone",
                       "subtotal", "delivery_fee", "total", "idempotency_key", "created_at", "updated_at")
    inlines = [OrderItemInline, DeliveryInline]