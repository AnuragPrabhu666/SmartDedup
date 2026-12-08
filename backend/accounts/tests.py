from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import User


class AccountAPITests(APITestCase):
    def test_register_and_get_profile(self):
        response = self.client.post(
            reverse("register"),
            {
                "username": "tester",
                "email": "tester@example.com",
                "password": "Strong-Test-Password-123",
                "confirm_password": "Strong-Test-Password-123",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        user = User.objects.get(username="tester")
        self.client.force_authenticate(user)
        response = self.client.get(reverse("me"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["email"], "tester@example.com")

    def test_password_change_validation(self):
        user = User.objects.create_user(
            username="tester",
            email="tester@example.com",
            password="Old-Strong-Password-123",
        )
        self.client.force_authenticate(user)

        response = self.client.post(
            reverse("change-password"),
            {
                "old_password": "wrong",
                "new_password": "New-Strong-Password-123",
                "confirm_password": "New-Strong-Password-123",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
