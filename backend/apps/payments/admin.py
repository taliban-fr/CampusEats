from django.contrib import admin

from .models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ("id", "order", "method", "status", "amount", "mpesa_receipt", "created_at")
    list_filter = ("status", "method")
    search_fields = ("order__reference", "mpesa_receipt", "checkout_request_id", "phone")
    readonly_fields = [f.name for f in Payment._meta.fields]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False