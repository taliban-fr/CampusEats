from rest_framework import mixins, status, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from .models import Order
from .serializers import OrderCreateSerializer, OrderSerializer
from .services import create_order

# Create your views here.

class OrderViewSet(mixins.CreateModelMixin, mixins.ListModelMixin,
                   mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """A customer can place orders and see ONLY their own orders."""
    permission_classes = [IsAuthenticated]
    lookup_field = "reference"
    lookup_value_regex = r"[A-Z0-9\-]+"

    def get_queryset(self):
        return (Order.objects.filter(customer=self.request.user)
                .select_related("delivery").prefetch_related("items", "payments"))

    def get_serializer_class(self):
        return OrderCreateSerializer if self.action == "create" else OrderSerializer

    def get_throttles(self):
        if self.action == "create":
            self.throttle_scope = "order_create"
            return [ScopedRateThrottle()]
        return super().get_throttles()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order, created = create_order(request.user, serializer.validated_data)
        data = OrderSerializer(order, context={"request": request}).data
        return Response(data, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)