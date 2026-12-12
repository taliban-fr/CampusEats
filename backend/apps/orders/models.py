from django.conf import settings
from django.db import models

# Create your models here.
class Order(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        CONFIRMED = "confirmed", "Confirmed"
        PREPARING = "preparing", "Preparing"
        READY = "ready", "Ready"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    class FulfilmentType(models.TextChoices):
        COLLECTION = "collection", "Collect at cafeteria"
        DELIVERY = "delivery", "Campus delivery"

    class PaymentMethod(models.TextChoices):
        MPESA = "mpesa", "M-Pesa"
        CASH = "cash", "Cash at collection"

    class PaymentStatus(models.TextChoices):
        UNPAID = "unpaid", "Unpaid"
        PAID = "paid", "Paid"
        FAILED = "failed", "Failed"

    reference = models.CharField(max_length=20, unique=True, editable=False)
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders")
    fulfilment_type = models.CharField(max_length=20, choices=FulfilmentType.choices)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)

    payment_method = models.CharField(max_length=20, choices=PaymentMethod.choices)
    payment_status = models.CharField(max_length=20, choices=PaymentStatus.choices, default=PaymentStatus.UNPAID)

    contact_phone = models.CharField(max_length=20)       # snapshot, for the rider and M-Pesa
    subtotal = models.DecimalField(max_digits=10, decimal_places=2)
    delivery_fee = models.DecimalField(max_digits=8, decimal_places=2, default=0)   # always 0 in V1
    total = models.DecimalField(max_digits=10, decimal_places=2)

    # Sent by the browser once per checkout attempt, so double clicks cannot create two orders
    idempotency_key = models.UUIDField(null=True, blank=True, editable=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["customer", "idempotency_key"],
                condition=models.Q(idempotency_key__isnull=False),
                name="uniq_order_idempotency_per_customer",
            )
        ]

    def __str__(self):
        return self.reference

class OrderItem(models.Model):
    """One line of an order. Everything here is a snapshot taken at purchase time."""
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    food_item = models.ForeignKey("menu.FoodItem", on_delete=models.PROTECT, related_name="order_items")
    name = models.CharField(max_length=150)
    unit_price = models.DecimalField(max_digits=8, decimal_places=2)
    options = models.JSONField(default=list)                  # [{"id", "name", "extra_price"}]
    options_price = models.DecimalField(max_digits=8, decimal_places=2, default=0)   # extras per unit
    quantity = models.PositiveSmallIntegerField()
    note = models.CharField(max_length=200, blank=True)
    line_total = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"{self.quantity} x {self.name}"

class OrderEvent(models.Model):
    """A line in an order's history (who did what, and when)."""
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="events")
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    message = models.CharField(max_length=255)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"{self.order.reference}: {self.message}"