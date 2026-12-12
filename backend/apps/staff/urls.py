from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import DashboardView, RiderViewSet, StaffOrderViewSet

router = SimpleRouter()
router.register("orders", StaffOrderViewSet, basename="staff-order")
router.register("riders", RiderViewSet, basename="staff-rider")

urlpatterns = [path("dashboard/", DashboardView.as_view(), name="staff-dashboard"), *router.urls]