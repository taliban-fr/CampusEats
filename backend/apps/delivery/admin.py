from django.contrib import admin

from .models import CampusResidence, Rider


@admin.register(CampusResidence)
class CampusResidenceAdmin(admin.ModelAdmin):
    list_display = ("name", "latitude", "longitude", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name",)


@admin.register(Rider)
class RiderAdmin(admin.ModelAdmin):
    list_display = ("name", "phone", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name", "phone")