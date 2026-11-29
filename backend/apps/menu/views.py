from rest_framework import viewsets, filters
from django_filters.rest_framework import DjangoFilterBackend
from .models import FoodCategory, FoodItem
from .serializers import FoodCategorySerializer, FoodItemSerializer


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = FoodCategory.objects.filter(is_active=True)
    serializer_class = FoodCategorySerializer


class FoodItemViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = (FoodItem.objects.filter(category__is_active=True)
                .select_related("category").prefetch_related("options"))
    serializer_class = FoodItemSerializer
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["category", "is_available"]
    search_fields = ["name", "description"]