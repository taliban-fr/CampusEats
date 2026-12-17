from decimal import Decimal

from rest_framework import serializers

from apps.inventory.models import StockMovement
from apps.menu.models import CustomizationOption, FoodCategory, FoodItem


def stock_info(item):
    record = getattr(item, "inventory", None)
    quantity = record.quantity if record else None
    threshold = record.reorder_threshold if record else 5
    return {
        "tracked": quantity is not None,
        "quantity": quantity,
        "reorder_threshold": threshold,
        "low": quantity is not None and quantity <= threshold,
    }


class ManageCategorySerializer(serializers.ModelSerializer):
    item_count = serializers.SerializerMethodField()

    class Meta:
        model = FoodCategory
        fields = ["id", "name", "description", "is_active", "item_count"]

    def get_item_count(self, obj):
        count = getattr(obj, "item_count", None)
        return count if count is not None else obj.items.count()


class ManageOptionSerializer(serializers.ModelSerializer):
    extra_price = serializers.DecimalField(max_digits=7, decimal_places=2, min_value=Decimal("0.00"))

    class Meta:
        model = CustomizationOption
        fields = ["id", "food_item", "name", "extra_price", "is_available"]


class ManageItemSerializer(serializers.ModelSerializer):
    price = serializers.DecimalField(max_digits=8, decimal_places=2, min_value=Decimal("1.00"))
    category_name = serializers.CharField(source="category.name", read_only=True)
    options = ManageOptionSerializer(many=True, read_only=True)
    stock = serializers.SerializerMethodField()

    class Meta:
        model = FoodItem
        fields = ["id", "category", "category_name", "name", "description", "price", "image",
                  "is_available", "prep_minutes", "options", "stock"]

    def get_stock(self, obj):
        return stock_info(obj)


class InventoryItemSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    tracked = serializers.SerializerMethodField()
    quantity = serializers.SerializerMethodField()
    reorder_threshold = serializers.SerializerMethodField()
    low = serializers.SerializerMethodField()

    class Meta:
        model = FoodItem
        fields = ["id", "name", "category_name", "is_available",
                  "tracked", "quantity", "reorder_threshold", "low"]

    def get_tracked(self, obj):
        return stock_info(obj)["tracked"]

    def get_quantity(self, obj):
        return stock_info(obj)["quantity"]

    def get_reorder_threshold(self, obj):
        return stock_info(obj)["reorder_threshold"]

    def get_low(self, obj):
        return stock_info(obj)["low"]


class AdjustStockSerializer(serializers.Serializer):
    change = serializers.IntegerField()
    reason = serializers.CharField(max_length=120, required=False, allow_blank=True)

    def validate_change(self, value):
        if value == 0:
            raise serializers.ValidationError("Enter a number other than zero.")
        return value


class ConfigureStockSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=0, allow_null=True)        # null = stop tracking
    reorder_threshold = serializers.IntegerField(min_value=0, required=False)


class StockMovementSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()
    order_reference = serializers.CharField(source="order.reference", read_only=True, default=None)

    class Meta:
        model = StockMovement
        fields = ["change", "quantity_after", "reason", "actor_name", "order_reference", "created_at"]

    def get_actor_name(self, obj):
        if obj.actor is None:
            return "System"
        return obj.actor.get_full_name() or obj.actor.get_username()