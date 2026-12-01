import re

from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers

from .models import CustomerProfile, User


def normalize_ke_phone(raw):
    """Return a Kenyan mobile number as 2547XXXXXXXX / 2541XXXXXXXX (what M-Pesa expects)."""
    digits = re.sub(r"[\s\-()]", "", raw or "").lstrip("+")
    if re.fullmatch(r"0[17]\d{8}", digits):
        digits = "254" + digits[1:]
    if not re.fullmatch(r"254[17]\d{8}", digits):
        raise serializers.ValidationError("Enter a valid Kenyan mobile number, e.g. 0712 345 678.")
    return digits


class RegisterSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=20)
    customer_type = serializers.ChoiceField(choices=CustomerProfile.CustomerType.choices)
    institution_id = serializers.CharField(max_length=50, required=False, allow_blank=True, default="")
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_email(self, value):
        value = value.strip().lower()
        if len(value) > 150:
            raise serializers.ValidationError("Email address is too long.")
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_phone(self, value):
        return normalize_ke_phone(value)

    def validate(self, attrs):
        candidate = User(
            username=attrs["email"], email=attrs["email"],
            first_name=attrs["first_name"], last_name=attrs["last_name"],
        )
        try:
            validate_password(attrs["password"], user=candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})
        return attrs

    @transaction.atomic
    def create(self, data):
        user = User.objects.create_user(
            username=data["email"], email=data["email"], password=data["password"],
            first_name=data["first_name"], last_name=data["last_name"],
            role=User.Role.CUSTOMER,  # never taken from the request
        )
        CustomerProfile.objects.create(
            user=user, phone=data["phone"],
            customer_type=data["customer_type"], institution_id=data.get("institution_id", ""),
        )
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        account = User.objects.filter(email__iexact=attrs["email"].strip()).first()
        user = None
        if account:
            user = authenticate(
                self.context.get("request"), username=account.username, password=attrs["password"]
            )
        if user is None:  # same message for "no such email" and "wrong password"
            raise serializers.ValidationError("Invalid email or password.")
        attrs["user"] = user
        return attrs


class UserSerializer(serializers.ModelSerializer):
    phone = serializers.SerializerMethodField()
    customer_type = serializers.SerializerMethodField()
    institution_id = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "role",
                  "phone", "customer_type", "institution_id"]
        read_only_fields = fields

    def _profile_value(self, obj, name):
        profile = getattr(obj, "profile", None)  # staff/admin accounts may have no profile
        return getattr(profile, name, "") if profile else ""

    def get_phone(self, obj):
        return self._profile_value(obj, "phone")

    def get_customer_type(self, obj):
        return self._profile_value(obj, "customer_type")

    def get_institution_id(self, obj):
        return self._profile_value(obj, "institution_id")