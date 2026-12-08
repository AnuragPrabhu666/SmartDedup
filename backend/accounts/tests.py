import os
import re
import smtplib
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken

from files.models import UploadedFile
from scans.models import ChunkBlob

from .models import User


class AccountAPITests(APITestCase):
    def test_registration_explains_weak_password(self):
        response = self.client.post(
            reverse("register"),
            {
                "username": "weakpassword",
                "email": "weakpassword@example.com",
                "password": "aaaa",
                "confirm_password": "aaaa",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        errors = " ".join(response.data["password"])
        self.assertIn("too short", errors)
        self.assertIn("at least one number", errors)
        self.assertIn("at least one special character", errors)

    def test_registration_requires_number_and_special_character(self):
        cases = (
            ("StrongPassword123", "special character"),
            ("Strong-Password", "number"),
        )
        for index, (password, missing_requirement) in enumerate(cases):
            with self.subTest(missing_requirement=missing_requirement):
                response = self.client.post(
                    reverse("register"),
                    {
                        "username": f"missing{index}",
                        "email": f"missing{index}@example.com",
                        "password": password,
                        "confirm_password": password,
                    },
                    format="json",
                )
                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn(
                    missing_requirement,
                    " ".join(response.data["password"]),
                )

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
        self.assertFalse(response.data["is_trial"])

    def test_free_trial_creates_temporary_authenticated_account(self):
        response = self.client.post(reverse("free-trial"), format="json")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        access = AccessToken(response.data["access"])
        user = User.objects.get(pk=access["user_id"])
        self.assertTrue(user.is_trial)
        self.assertRegex(user.username, r"^trial_[0-9a-f]{6}$")

        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {response.data['access']}"
        )
        profile = self.client.get(reverse("me"))
        self.assertEqual(profile.status_code, status.HTTP_200_OK)
        self.assertTrue(profile.data["is_trial"])

    def test_trial_logout_deletes_account_and_stored_files(self):
        user = User.objects.create_user(
            username="trial_test",
            email="trial_test@trial.smartdedup.invalid",
            password="Generated-Random-Password-123!",
            is_trial=True,
        )
        self.client.force_authenticate(user)

        with TemporaryDirectory() as media_root:
            with override_settings(MEDIA_ROOT=media_root):
                uploaded = UploadedFile(
                    owner=user,
                    original_name="trial.txt",
                    size=5,
                )
                uploaded.file.save(
                    "trial.txt",
                    SimpleUploadedFile("trial.txt", b"trial"),
                    save=True,
                )
                chunk = ChunkBlob(owner=user, sha256="b" * 64, size=5)
                chunk.data.save(
                    "chunk",
                    SimpleUploadedFile("chunk", b"chunk"),
                    save=True,
                )
                stored_paths = [uploaded.file.path, chunk.data.path]

                with self.captureOnCommitCallbacks(execute=True):
                    response = self.client.post(reverse("logout"))

                self.assertEqual(
                    response.status_code,
                    status.HTTP_204_NO_CONTENT,
                )
                self.assertFalse(User.objects.filter(pk=user.pk).exists())
                self.assertFalse(UploadedFile.objects.filter(owner_id=user.pk).exists())
                self.assertFalse(ChunkBlob.objects.filter(owner_id=user.pk).exists())
                for path in stored_paths:
                    self.assertFalse(os.path.exists(path))

    def test_regular_logout_does_not_delete_account(self):
        user = User.objects.create_user(
            username="regular_user",
            email="regular@example.com",
            password="Strong-Password-123",
        )
        self.client.force_authenticate(user)

        response = self.client.post(reverse("logout"))

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertTrue(User.objects.filter(pk=user.pk).exists())

    def test_login_shows_clear_generic_credentials_error(self):
        User.objects.create_user(
            username="tester",
            email="tester@example.com",
            password="Strong-Password-123",
        )

        response = self.client.post(
            reverse("login"),
            {"username": "tester", "password": "wrong-password"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(response.data["detail"], "Incorrect username or password.")

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        FRONTEND_URL="http://testserver",
    )
    def test_password_reset_email_and_confirmation(self):
        user = User.objects.create_user(
            username="tester",
            email="tester@example.com",
            password="Old-Strong-Password-123",
        )

        response = self.client.post(
            reverse("password-reset-request"),
            {"email": "TESTER@example.com"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["tester@example.com"])

        code = re.search(r"\b(\d{6})\b", mail.outbox[0].body)
        self.assertIsNotNone(code)
        otp = code.group(1)

        response = self.client.post(
            reverse("password-reset-verify-otp"),
            {"email": "tester@example.com", "otp": otp},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        response = self.client.post(
            reverse("password-reset-complete"),
            {
                "reset_token": response.data["reset_token"],
                "new_password": "New-Strong-Password-456",
                "confirm_password": "New-Strong-Password-456",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertTrue(user.check_password("New-Strong-Password-456"))
        self.assertFalse(user.check_password("Old-Strong-Password-123"))

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        FRONTEND_URL="http://testserver",
    )
    def test_password_reset_rejects_incorrect_otp(self):
        User.objects.create_user(
            username="tester",
            email="tester@example.com",
            password="Old-Strong-Password-123",
        )
        request_response = self.client.post(
            reverse("password-reset-request"),
            {"email": "tester@example.com"},
            format="json",
        )
        self.assertEqual(request_response.status_code, status.HTTP_200_OK)
        actual_code = re.search(r"\b(\d{6})\b", mail.outbox[0].body).group(1)
        wrong_code = "000000" if actual_code != "000000" else "000001"

        response = self.client.post(
            reverse("password-reset-verify-otp"),
            {"email": "tester@example.com", "otp": wrong_code},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(
            response.data["detail"],
            "The verification code is invalid or has expired.",
        )

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        FRONTEND_URL="http://testserver",
    )
    def test_password_reset_request_does_not_disclose_unknown_email(self):
        response = self.client.post(
            reverse("password-reset-request"),
            {"email": "unknown@example.com"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["detail"],
            "If an account exists for that email, a password reset code has been sent.",
        )
        self.assertEqual(len(mail.outbox), 0)

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.smtp.EmailBackend",
        EMAIL_HOST_USER="",
        EMAIL_HOST_PASSWORD="",
    )
    def test_password_reset_reports_missing_smtp_configuration(self):
        user = User.objects.create_user(
            username="tester",
            email="tester@example.com",
            password="Old-Strong-Password-123",
        )

        response = self.client.post(
            reverse("password-reset-request"),
            {"email": user.email},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_503_SERVICE_UNAVAILABLE,
        )
        self.assertIn("EMAIL_HOST_USER", response.data["detail"])
        self.assertFalse(user.password_reset_codes.exists())

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.smtp.EmailBackend",
        EMAIL_HOST_USER="sender@gmail.com",
        EMAIL_HOST_PASSWORD="configured-app-password",
    )
    @patch(
        "accounts.views.send_mail",
        side_effect=smtplib.SMTPAuthenticationError(535, b"Authentication failed"),
    )
    def test_password_reset_explains_smtp_authentication_failure(self, send_mail_mock):
        user = User.objects.create_user(
            username="tester",
            email="tester@example.com",
            password="Old-Strong-Password-123",
        )

        response = self.client.post(
            reverse("password-reset-request"),
            {"email": user.email},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_503_SERVICE_UNAVAILABLE,
        )
        self.assertIn("Google App Password", response.data["detail"])
        self.assertFalse(user.password_reset_codes.exists())
        send_mail_mock.assert_called_once()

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

    def test_account_delete_requires_password_and_typed_confirmation(self):
        user = User.objects.create_user(
            username="deleteme",
            email="deleteme@example.com",
            password="Strong-Password-123",
        )
        self.client.force_authenticate(user)

        response = self.client.post(
            reverse("delete-account"),
            {"current_password": "wrong", "confirmation": "DELETE"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(User.objects.filter(pk=user.pk).exists())

        response = self.client.post(
            reverse("delete-account"),
            {"current_password": "Strong-Password-123", "confirmation": "delete"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(User.objects.filter(pk=user.pk).exists())

    def test_account_delete_removes_user_records_and_stored_files(self):
        user = User.objects.create_user(
            username="deleteme",
            email="deleteme@example.com",
            password="Strong-Password-123",
        )
        self.client.force_authenticate(user)

        with TemporaryDirectory() as media_root:
            with override_settings(MEDIA_ROOT=media_root):
                uploaded = UploadedFile(
                    owner=user,
                    original_name="original.txt",
                    size=8,
                )
                uploaded.file.save(
                    "original.txt",
                    SimpleUploadedFile("original.txt", b"original"),
                    save=True,
                )
                chunk = ChunkBlob(owner=user, sha256="a" * 64, size=5)
                chunk.data.save(
                    "chunk",
                    SimpleUploadedFile("chunk", b"chunk"),
                    save=True,
                )
                stored_paths = [uploaded.file.path, chunk.data.path]

                with self.captureOnCommitCallbacks(execute=True):
                    response = self.client.post(
                        reverse("delete-account"),
                        {
                            "current_password": "Strong-Password-123",
                            "confirmation": "DELETE",
                        },
                        format="json",
                    )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_204_NO_CONTENT,
                )
                self.assertFalse(User.objects.filter(pk=user.pk).exists())
                self.assertFalse(UploadedFile.objects.filter(owner_id=user.pk).exists())
                self.assertFalse(ChunkBlob.objects.filter(owner_id=user.pk).exists())
                for path in stored_paths:
                    self.assertFalse(os.path.exists(path))
