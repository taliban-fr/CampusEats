from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import AreaView, ResidenceViewSet

router = DefaultRouter()
router.register("residences", ResidenceViewSet, basename="residence")

urlpatterns = [path("area/", AreaView.as_view(), name="delivery-area"), *router.urls]