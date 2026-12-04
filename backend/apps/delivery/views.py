from rest_framework import viewsets
from .models import CampusResidence
from .serializers import ResidenceSerializer


# Create your views here.
class ResidenceViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = CampusResidence.objects.filter(is_active=True)
    serializer_class = ResidenceSerializer