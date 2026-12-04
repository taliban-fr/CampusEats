from django.contrib import admin
from .models import CampusResidence

# Register your models here.

@admin.register(CampusResidence)
class CampusResidenceAdmin(admin.ModelAdmin):
    list_display = ("name", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name",)