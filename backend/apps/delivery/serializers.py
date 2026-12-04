from rest_framework import serializers
from .models import CampusResidence


class ResidenceSerializer(serializers.ModelSerializer):
    class Meta:
        model = CampusResidence
        fields = ["id", "name", "description", "latitude", "longitude"]