from django.urls import path

from . import views

urlpatterns = [
    path("initiate/", views.InitiateView.as_view(), name="payments-initiate"),
    path("<int:pk>/status/", views.StatusView.as_view(), name="payments-status"),
    path("callback/<str:token>/", views.CallbackView.as_view(), name="payments-callback"),
]