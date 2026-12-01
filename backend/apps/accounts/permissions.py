from rest_framework.permissions import BasePermission

from .models import User


class _RolePermission(BasePermission):
    allowed_roles = ()

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role in self.allowed_roles)


class IsStaffMember(_RolePermission):
    allowed_roles = (User.Role.STAFF, User.Role.MANAGER, User.Role.ADMIN)


class IsManager(_RolePermission):
    allowed_roles = (User.Role.MANAGER, User.Role.ADMIN)