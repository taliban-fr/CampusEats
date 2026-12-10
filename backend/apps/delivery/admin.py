from django.contrib import admin
from .models import CampusResidence


@admin.register(CampusResidence)
class CampusResidenceAdmin(admin.ModelAdmin):
    list_display = ("name", "latitude", "longitude", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name",)