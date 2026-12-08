import shutil
import tempfile

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User


FILE_TEST_MEDIA_ROOT = tempfile.mkdtemp()


@override_settings(MEDIA_ROOT=FILE_TEST_MEDIA_ROOT)
class UploadedFileAPITests(APITestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(FILE_TEST_MEDIA_ROOT, ignore_errors=True)

    def setUp(self):
        self.user = User.objects.create_user(
            username="tester",
            email="tester@example.com",
            password="Strong-Password-123",
        )
        self.client.force_authenticate(self.user)

    def test_upload_list_and_delete_file(self):
        upload = SimpleUploadedFile(
            "hello.txt",
            b"hello smartdedup",
            content_type="text/plain",
        )
        response = self.client.post(
            reverse("file-list"),
            {"file": upload},
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        file_id = response.data["id"]

        response = self.client.get(reverse("file-list"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)

        response = self.client.delete(
            reverse("file-detail", kwargs={"pk": file_id})
        )
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(self.user.files.count(), 0)

    def test_user_cannot_delete_another_users_file(self):
        other = User.objects.create_user(
            username="other",
            email="other@example.com",
            password="Strong-Password-123",
        )
        upload = SimpleUploadedFile("secret.txt", b"secret")
        response = self.client.post(
            reverse("file-list"),
            {"file": upload},
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        file_id = response.data["id"]

        self.client.force_authenticate(other)
        response = self.client.delete(
            reverse("file-detail", kwargs={"pk": file_id})
        )
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
