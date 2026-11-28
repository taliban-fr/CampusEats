from django.contrib import admin
from .models import FoodCategory, FoodItem, CustomizationOption

# Register your models here.
class OptionInline(admin.TabularInline):
    model = CustomizationOption
    extra = 1


@admin.register(FoodItem)
class FoodItemAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "price", "is_available")
    list_filter = ("category", "is_available")
    inlines = [OptionInline]


admin.site.register(FoodCategory)