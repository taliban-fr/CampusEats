from rest_framework.routers import DefaultRouter
from .views import ResidenceViewSet

router = DefaultRouter()
router.register("residences", ResidenceViewSet, basename="residence")
urlpatterns = router.urls