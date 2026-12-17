from django.db.models import Prefetch
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, viewsets

from .models import CustomizationOption, FoodCategory, FoodItem
from .serializers import FoodCategorySerializer, FoodItemSerializer


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = FoodCategory.objects.filter(is_active=True)
    serializer_class = FoodCategorySerializer


class FoodItemViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = (
        FoodItem.objects.filter(category__is_active=True)
        .select_related("category", "inventory")
        .prefetch_related(
            Prefetch("options", queryset=CustomizationOption.objects.filter(is_available=True))
        )
    )
    serializer_class = FoodItemSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["category", "is_available"]
    search_fields = ["name", "description"]