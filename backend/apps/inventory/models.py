from django.conf import settings
from django.db import models


class InventoryRecord(models.Model):
    """Stock for one menu item. quantity=None means the item is not stock-tracked (unlimited)."""
    food_item = models.OneToOneField("menu.FoodItem", on_delete=models.CASCADE, related_name="inventory")
    quantity = models.PositiveIntegerField(null=True, blank=True)
    reorder_threshold = models.PositiveIntegerField(default=5)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.food_item.name}: {'not tracked' if self.quantity is None else self.quantity}"


class StockMovement(models.Model):
    """One line of an item's stock history."""
    food_item = models.ForeignKey("menu.FoodItem", on_delete=models.CASCADE, related_name="stock_movements")
    change = models.IntegerField()
    quantity_after = models.PositiveIntegerField(null=True, blank=True)
    reason = models.CharField(max_length=120)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    order = models.ForeignKey("orders.Order", null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return f"{self.food_item.name} {self.change:+d} ({self.reason})"