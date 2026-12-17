from django.db.models import Count, ProtectedError
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response

from apps.accounts.permissions import IsManager
from apps.inventory import services as inventory
from apps.inventory.models import StockMovement
from apps.menu.models import CustomizationOption, FoodCategory, FoodItem

from .manage_serializers import (
    AdjustStockSerializer, ConfigureStockSerializer, InventoryItemSerializer,
    ManageCategorySerializer, ManageItemSerializer, ManageOptionSerializer, StockMovementSerializer,
)


class ManageCategoryViewSet(viewsets.ModelViewSet):
    permission_classes = [IsManager]
    serializer_class = ManageCategorySerializer
    queryset = FoodCategory.objects.annotate(item_count=Count("items")).order_by("name")

    def destroy(self, request, *args, **kwargs):
        category = self.get_object()
        try:
            category.delete()
        except ProtectedError:
            raise ValidationError({
                "detail": "This category still has food items. Move or remove them first, or switch the category off."
            })
        return Response(status=204)


class ManageItemViewSet(viewsets.ModelViewSet):
    permission_classes = [IsManager]
    serializer_class = ManageItemSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]      # photos arrive as multipart

    def get_queryset(self):
        queryset = (
            FoodItem.objects.select_related("category", "inventory")
            .prefetch_related("options").order_by("category__name", "name")
        )
        params = self.request.query_params
        if params.get("category", "").isdigit():
            queryset = queryset.filter(category_id=params["category"])
        term = params.get("q", "").strip()
        if term:
            queryset = queryset.filter(name__icontains=term)
        return queryset

    def destroy(self, request, *args, **kwargs):
        item = self.get_object()
        try:
            item.delete()
        except ProtectedError:
            raise ValidationError({
                "detail": "This item has been ordered before, so it can't be deleted. Mark it unavailable instead."
            })
        return Response(status=204)


class ManageOptionViewSet(viewsets.ModelViewSet):
    permission_classes = [IsManager]
    serializer_class = ManageOptionSerializer

    def get_queryset(self):
        queryset = CustomizationOption.objects.order_by("food_item_id", "name")
        if self.request.query_params.get("food_item", "").isdigit():
            queryset = queryset.filter(food_item_id=self.request.query_params["food_item"])
        return queryset


class InventoryViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Stock levels for every menu item, plus the actions that change them."""
    permission_classes = [IsManager]
    serializer_class = InventoryItemSerializer
    queryset = FoodItem.objects.select_related("category", "inventory").order_by("category__name", "name")

    def _fresh(self, item):
        return InventoryItemSerializer(self.get_queryset().get(pk=item.pk)).data

    @action(detail=True, methods=["post"])
    def adjust(self, request, pk=None):
        item = self.get_object()
        data = AdjustStockSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        reason = data.validated_data.get("reason") or "Manual adjustment"
        inventory.adjust_stock(item.pk, data.validated_data["change"], reason, request.user)
        return Response(self._fresh(item))

    @action(detail=True, methods=["post"])
    def configure(self, request, pk=None):
        item = self.get_object()
        data = ConfigureStockSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        inventory.configure_stock(
            item.pk, quantity=data.validated_data["quantity"],
            reorder_threshold=data.validated_data.get("reorder_threshold"), actor=request.user,
        )
        return Response(self._fresh(item))

    @action(detail=True, methods=["get"])
    def movements(self, request, pk=None):
        item = self.get_object()
        moves = StockMovement.objects.filter(food_item=item).select_related("actor", "order")[:25]
        return Response(StockMovementSerializer(moves, many=True).data)