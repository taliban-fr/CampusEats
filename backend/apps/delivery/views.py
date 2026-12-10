from rest_framework import viewsets
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .areas import delivery_area
from .models import CampusResidence
from .serializers import ResidenceSerializer


class ResidenceViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = CampusResidence.objects.filter(is_active=True)
    serializer_class = ResidenceSerializer


class AreaView(APIView):
    """The delivery area the map should show. bounds is null if no residence has coordinates."""
    permission_classes = [AllowAny]

    def get(self, request):
        area = delivery_area()
        if area is None:
            return Response({"bounds": None, "center": None})
        center = {
            "latitude": (area["south"] + area["north"]) / 2,
            "longitude": (area["west"] + area["east"]) / 2,
        }
        return Response({"bounds": area, "center": center})