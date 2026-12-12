from datetime import datetime, time, timedelta
from decimal import Decimal

from django.db.models import Count, Q, Sum
from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsStaffMember
from apps.orders import workflow
from apps.orders.models import Order
from apps.payments.services import record_cash_payment

from .serializers import StaffOrderDetailSerializer, StaffOrderSerializer

FINISHED = [Order.Status.COMPLETED, Order.Status.CANCELLED]


class StaffOrderViewSet(viewsets.ReadOnlyModelViewSet):
    """Every customer's orders. Staff, managers and admins only."""
    permission_classes = [IsStaffMember]
    lookup_field = "reference"
    lookup_value_regex = r"[A-Z0-9\-]+"

    def get_queryset(self):
        queryset = (
            Order.objects.select_related("customer", "delivery")
            .prefetch_related("items", "payments", "events")
        )
        if self.action != "list":
            return queryset

        params = self.request.query_params
        status_value = params.get("status")
        if status_value == "active":
            queryset = queryset.exclude(status__in=FINISHED)
        elif status_value:
            queryset = queryset.filter(status=status_value)

        try:
            day = parse_date(params.get("date", ""))
        except ValueError:
            day = None
        if day:
            queryset = queryset.filter(created_at__date=day)

        for key in ("fulfilment_type", "payment_method", "payment_status"):
            if params.get(key):
                queryset = queryset.filter(**{key: params[key]})

        term = params.get("q", "").strip()
        if term:
            queryset = queryset.filter(
                Q(reference__icontains=term) | Q(contact_phone__icontains=term)
                | Q(customer__email__icontains=term)
                | Q(customer__first_name__icontains=term) | Q(customer__last_name__icontains=term)
            )
        return queryset

    def get_serializer_class(self):
        return StaffOrderSerializer if self.action == "list" else StaffOrderDetailSerializer

    def list(self, request, *args, **kwargs):
        queryset = self.get_queryset()[:200]
        return Response(self.get_serializer(queryset, many=True).data)

    def _fresh(self, order):
        fresh = self.get_queryset().get(pk=order.pk)
        return StaffOrderDetailSerializer(fresh, context=self.get_serializer_context()).data

    @action(detail=True, methods=["post"])
    def transition(self, request, reference=None):
        order = self.get_object()
        workflow.change_status(order, request.data.get("status"), request.user)
        return Response(self._fresh(order))

    @action(detail=True, methods=["post"], url_path="mark-paid")
    def mark_paid(self, request, reference=None):
        order = self.get_object()
        record_cash_payment(order, request.user)
        return Response(self._fresh(order))


class DashboardView(APIView):
    permission_classes = [IsStaffMember]

    def get(self, request):
        today = timezone.localdate()
        start = timezone.make_aware(datetime.combine(today, time.min))
        todays = Order.objects.filter(created_at__gte=start, created_at__lt=start + timedelta(days=1))
        live = Order.objects.exclude(status__in=FINISHED)
        by_status = dict(live.values_list("status").annotate(n=Count("id")))

        def total(queryset):
            return str(queryset.aggregate(t=Sum("total"))["t"] or Decimal("0.00"))

        counted = todays.exclude(status=Order.Status.CANCELLED)
        return Response({
            "date": today.isoformat(),
            "orders_today": todays.count(),
            "sales_today": total(counted.filter(payment_status=Order.PaymentStatus.PAID)),
            "unpaid_today": total(counted.exclude(payment_status=Order.PaymentStatus.PAID)),
            "completed_today": todays.filter(status=Order.Status.COMPLETED).count(),
            "cancelled_today": todays.filter(status=Order.Status.CANCELLED).count(),
            "queue": {s: by_status.get(s, 0) for s in ("pending", "confirmed", "preparing", "ready")},
            "awaiting_payment": live.filter(payment_method=Order.PaymentMethod.MPESA)
                                    .exclude(payment_status=Order.PaymentStatus.PAID).count(),
        })