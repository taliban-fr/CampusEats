from rest_framework import serializers
from .models import FoodCategory, FoodItem, CustomizationOption


class OptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = CustomizationOption
        fields = ["id", "name", "extra_price"]


class FoodItemSerializer(serializers.ModelSerializer):
    options = OptionSerializer(many=True, read_only=True)
    category_name = serializers.CharField(source="category.name", read_only=True)

    stock_left = serializers.SerializerMethodField()

    def get_stock_left(self, obj):
        record = getattr(obj, "inventory", None)
        if record is not None and record.quantity is not None and record.quantity <= record.reorder_threshold:
            return record.quantity
        return None

    class Meta:
        model = FoodItem
        fields = ["id", "category", "category_name", "name", "description",
                  "price", "image", "is_available", "prep_minutes", "options", "stock_left"]


class FoodCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = FoodCategory
        fields = ["id", "name", "description"]