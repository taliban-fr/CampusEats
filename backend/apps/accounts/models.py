from django.contrib.auth.models import AbstractUser
from django.db import models

# Create your models here.

class User(AbstractUser):
    class Role(models.TextChoices):
        CUSTOMER = "customer", "Customer"
        STAFF = "staff", "Cafeteria staff"
        MANAGER = "manager", "Cafeteria manager"
        ADMIN = "admin", "System administrator"

    email = models.EmailField(unique=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.CUSTOMER)


class CustomerProfile(models.Model):
    class CustomerType(models.TextChoices):
        STUDENT = "student", "Student"
        LECTURER = "lecturer", "Lecturer / staff"
        VISITOR = "visitor", "Visitor"

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    phone = models.CharField(max_length=20, blank=True)
    customer_type = models.CharField(
        max_length=20, choices=CustomerType.choices, default=CustomerType.STUDENT
    )
    institution_id = models.CharField(max_length=50, blank=True)

    def __str__(self):
        return f"Profile of {self.user.username}"