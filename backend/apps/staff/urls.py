from django.urls import path
from rest_framework.routers import SimpleRouter

from .manage_views import (
    InventoryViewSet, ManageCategoryViewSet, ManageItemViewSet, ManageOptionViewSet,
)
from .views import DashboardView, RiderViewSet, StaffOrderViewSet

router = SimpleRouter()
router.register("orders", StaffOrderViewSet, basename="staff-order")
router.register("riders", RiderViewSet, basename="staff-rider")
router.register("menu/categories", ManageCategoryViewSet, basename="manage-category")
router.register("menu/items", ManageItemViewSet, basename="manage-item")
router.register("menu/options", ManageOptionViewSet, basename="manage-option")
router.register("inventory", InventoryViewSet, basename="manage-inventory")

urlpatterns = [path("dashboard/", DashboardView.as_view(), name="staff-dashboard"), *router.urls]