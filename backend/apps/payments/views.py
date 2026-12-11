import hmac
import logging

from django.conf import settings
from django.http import Http404
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.orders.models import Order

from . import services
from .models import Payment
from .serializers import InitiateSerializer, PaymentSerializer

logger = logging.getLogger(__name__)


class InitiateView(APIView):
    """Start (or resume) an M-Pesa payment for one of the customer's own orders."""
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "payment_initiate"

    def post(self, request):
        serializer = InitiateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = get_object_or_404(Order, reference=serializer.validated_data["order"], customer=request.user)
        try:
            payment, created = services.initiate_mpesa_payment(order, serializer.validated_data.get("phone"))
        except services.PaymentGatewayError:
            return Response(
                {"detail": "We couldn't reach M-Pesa right now. Please try again in a moment."},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        code = status.HTTP_201_CREATED if created else status.HTTP_200_OK
        return Response(PaymentSerializer(payment).data, status=code)


class StatusView(APIView):
    """The page polls this. If the callback has not arrived, we ask M-Pesa directly."""
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        payment = get_object_or_404(Payment, pk=pk, order__customer=request.user)
        services.refresh_payment(payment)
        payment.refresh_from_db()
        return Response(PaymentSerializer(payment).data)


class CallbackView(APIView):
    """Safaricom posts the result here. No login: the secret in the URL and a matching
    request we created ourselves are what we trust."""
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request, token):
        expected = settings.MPESA_CALLBACK_TOKEN
        if not expected or not hmac.compare_digest(token.encode(), expected.encode()):
            raise Http404
        try:
            services.handle_callback(request.data)
        except Exception:
            logger.exception("Error while handling an M-Pesa callback")
        return Response({"ResultCode": 0, "ResultDesc": "Accepted"})     # always acknowledge