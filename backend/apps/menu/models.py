from django.db import models

# Create your models here.

class FoodCategory(models.Model):
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name_plural = "food categories"

    def __str__(self):
        return self.name


class FoodItem(models.Model):
    category = models.ForeignKey(FoodCategory, on_delete=models.PROTECT, related_name="items")
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True)
    price = models.DecimalField(max_digits=8, decimal_places=2)  # KSh
    image = models.ImageField(upload_to="food/", blank=True)
    is_available = models.BooleanField(default=True)
    prep_minutes = models.PositiveSmallIntegerField(default=10)

    def __str__(self):
        return self.name


class CustomizationOption(models.Model):
    food_item = models.ForeignKey(FoodItem, on_delete=models.CASCADE, related_name="options")
    name = models.CharField(max_length=100)
    extra_price = models.DecimalField(max_digits=7, decimal_places=2, default=0)
    is_available = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.name} (+{self.extra_price})"