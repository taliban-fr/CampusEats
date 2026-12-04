from django.db import models

# Create your models here.
class CampusResidence(models.Model):
    name = models.CharField(max_length=120, unique=True)
    description = models.CharField(max_length=255, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Delivery(models.Model):
    class Status(models.TextChoices):
        AWAITING_ASSIGNMENT = "awaiting_assignment", "Awaiting assignment"
        RIDER_ASSIGNED = "rider_assigned", "Rider assigned"
        PICKED_UP = "picked_up", "Picked up"
        OUT_FOR_DELIVERY = "out_for_delivery", "Out for delivery"
        DELIVERED = "delivered", "Delivered"

    order = models.OneToOneField("orders.Order", on_delete=models.CASCADE, related_name="delivery")
    # The residence may be edited or deactivated later, so the destination is also copied below.
    residence = models.ForeignKey(
        CampusResidence, null=True, blank=True, on_delete=models.SET_NULL, related_name="deliveries"
    )
    destination_name = models.CharField(max_length=120)          # snapshot
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)   # for the map pin later
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    room_number = models.CharField(max_length=30)
    instructions = models.CharField(max_length=255, blank=True)
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.AWAITING_ASSIGNMENT)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Delivery for {self.order.reference}"