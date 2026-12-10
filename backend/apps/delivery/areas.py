from django.conf import settings
from django.db.models import Max, Min

from .models import CampusResidence


def delivery_area():
    """The approved delivery area: a box around every active residence that has
    coordinates, plus a margin. Returns None when no residence has coordinates."""
    box = CampusResidence.objects.filter(
        is_active=True, latitude__isnull=False, longitude__isnull=False
    ).aggregate(s=Min("latitude"), n=Max("latitude"), w=Min("longitude"), e=Max("longitude"))
    if box["s"] is None:
        return None
    margin = getattr(settings, "DELIVERY_AREA_MARGIN_DEG", 0.003)
    return {
        "south": float(box["s"]) - margin,
        "north": float(box["n"]) + margin,
        "west": float(box["w"]) - margin,
        "east": float(box["e"]) + margin,
    }


def point_in_area(area, latitude, longitude):
    return (
        area is not None
        and area["south"] <= latitude <= area["north"]
        and area["west"] <= longitude <= area["east"]
    )