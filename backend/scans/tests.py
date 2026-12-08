import shutil
import tempfile

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User
from files.models import UploadedFile
from scans.models import ChunkRecord
from scans.services import run_block_level_scan, run_file_level_scan


SCAN_TEST_MEDIA_ROOT = tempfile.mkdtemp()


@override_settings(MEDIA_ROOT=SCAN_TEST_MEDIA_ROOT)
class ScanAPITests(APITestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(SCAN_TEST_MEDIA_ROOT, ignore_errors=True)

    def setUp(self):
        self.user = User.objects.create_user(
            username="tester",
            email="tester@example.com",
            password="Strong-Password-123",
        )
        self.client.force_authenticate(self.user)

    def upload(self, name, data):
        upload = SimpleUploadedFile(name, data)
        response = self.client.post(
            reverse("file-list"),
            {"file": upload},
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        return response.data["id"]

    def test_file_level_scan_and_cleanup(self):
        self.upload("a.txt", b"identical content")
        self.upload("b.txt", b"identical content")

        response = self.client.post(
            reverse("scan-list"),
            {"method": "file"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        scan_id = response.data["id"]

        detail = self.client.get(
            reverse("scan-detail", kwargs={"pk": scan_id})
        )
        self.assertEqual(detail.status_code, status.HTTP_200_OK)
        self.assertEqual(detail.data["duplicate_files"], 1)
        self.assertEqual(detail.data["reclaimable_bytes"], len(b"identical content"))

        preview = self.client.get(
            reverse("cleanup-preview", kwargs={"pk": scan_id})
        )
        self.assertEqual(preview.status_code, status.HTTP_200_OK)
        self.assertEqual(preview.data["files_to_remove"], 1)

        cleanup = self.client.post(
            reverse("cleanup", kwargs={"pk": scan_id}),
            {"confirm": True},
            format="json",
        )
        self.assertEqual(cleanup.status_code, status.HTTP_200_OK)
        self.assertEqual(cleanup.data["files_removed"], 1)
        self.assertEqual(UploadedFile.objects.filter(owner=self.user).count(), 1)

    def test_block_scan_builds_and_verifies_chunk_store(self):
        data = b"repeated block " * 700
        self.upload("a.bin", data)
        self.upload("b.bin", data)

        response = self.client.post(
            reverse("scan-list"),
            {"method": "block", "chunk_size": 4096, "chunking": "fixed"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        scan_id = response.data["id"]
        self.assertGreater(ChunkRecord.objects.filter(scan_id=scan_id).count(), 0)

        verify = self.client.get(
            reverse("chunk-store-verify", kwargs={"pk": scan_id})
        )
        self.assertEqual(verify.status_code, status.HTTP_200_OK)
        self.assertTrue(verify.data["valid"])
        self.assertEqual(verify.data["verified_files"], 2)

    def test_block_scan_rejects_bad_chunk_size(self):
        response = self.client.post(
            reverse("scan-list"),
            {"method": "block", "chunk_size": 1234, "chunking": "fixed"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_block_scan_cleanup_removes_exact_duplicates(self):
        data = b"identical block data " * 300
        self.upload("a.bin", data)
        self.upload("b.bin", data)

        scan_response = self.client.post(
            reverse("scan-list"),
            {"method": "block", "chunk_size": 4096, "chunking": "fixed"},
            format="json",
        )
        self.assertEqual(scan_response.status_code, status.HTTP_201_CREATED)
        scan_id = scan_response.data["id"]

        preview = self.client.get(
            reverse("cleanup-preview", kwargs={"pk": scan_id})
        )
        self.assertEqual(preview.status_code, status.HTTP_200_OK)
        self.assertEqual(preview.data["files_to_remove"], 1)

        cleanup = self.client.post(
            reverse("cleanup", kwargs={"pk": scan_id}),
            {"confirm": True},
            format="json",
        )
        self.assertEqual(cleanup.status_code, status.HTTP_200_OK)
        self.assertEqual(cleanup.data["files_removed"], 1)
        self.assertEqual(UploadedFile.objects.filter(owner=self.user).count(), 1)
