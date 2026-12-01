from django.core.cache import cache
from django.urls import reverse
from rest_framework.test import APIClient, APITestCase

# Create your tests here.
from .models import User

STRONG = "Campus!Eats2026"
PAYLOAD = {
    "first_name": "Amina", "last_name": "Wanjiru", "email": "amina@example.com",
    "phone": "0712 345 678", "customer_type": "student", "institution_id": "A123456",
    "password": STRONG,
}


class AuthTests(APITestCase):
    def setUp(self):
        cache.clear()  # reset rate limits between tests

    def make_user(self, email="a@example.com"):
        return User.objects.create_user(username=email, email=email, password=STRONG)

    def test_register_creates_customer_and_logs_in(self):
        res = self.client.post(reverse("auth-register"), PAYLOAD, format="json")
        self.assertEqual(res.status_code, 201)
        user = User.objects.get(email="amina@example.com")
        self.assertEqual(user.role, User.Role.CUSTOMER)
        self.assertEqual(user.profile.phone, "254712345678")
        me = self.client.get(reverse("auth-me"))
        self.assertEqual(me.data["user"]["email"], "amina@example.com")

    def test_register_cannot_choose_a_role(self):
        self.client.post(reverse("auth-register"), {**PAYLOAD, "role": "admin"}, format="json")
        self.assertEqual(User.objects.get(email="amina@example.com").role, User.Role.CUSTOMER)

    def test_duplicate_email_is_rejected_case_insensitively(self):
        self.make_user("amina@example.com")
        res = self.client.post(reverse("auth-register"), {**PAYLOAD, "email": "AMINA@example.com"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("email", res.data)

    def test_weak_password_is_rejected(self):
        res = self.client.post(reverse("auth-register"), {**PAYLOAD, "password": "12345678"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("password", res.data)

    def test_invalid_phone_is_rejected(self):
        res = self.client.post(reverse("auth-register"), {**PAYLOAD, "phone": "12345"}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("phone", res.data)

    def test_login_and_logout(self):
        self.make_user()
        res = self.client.post(reverse("auth-login"), {"email": "a@example.com", "password": STRONG}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(self.client.get(reverse("auth-me")).data["user"]["email"], "a@example.com")
        self.assertEqual(self.client.post(reverse("auth-logout")).status_code, 204)
        self.assertIsNone(self.client.get(reverse("auth-me")).data["user"])

    def test_wrong_password_gives_generic_error(self):
        self.make_user()
        res = self.client.post(reverse("auth-login"), {"email": "a@example.com", "password": "nope"}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_me_is_null_for_visitors(self):
        self.assertIsNone(self.client.get(reverse("auth-me")).data["user"])

    def test_login_requires_csrf_token(self):
        self.make_user()
        client = APIClient(enforce_csrf_checks=True)
        data = {"email": "a@example.com", "password": STRONG}
        self.assertEqual(client.post(reverse("auth-login"), data, format="json").status_code, 403)
        client.get(reverse("auth-csrf"))
        token = client.cookies["csrftoken"].value
        res = client.post(reverse("auth-login"), data, format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(res.status_code, 200)