from django.conf import settings
from django.db import models

from files.models import UploadedFile


class ScanJob(models.Model):
    METHOD_CHOICES = [
        ("file", "File-level"),
        ("block", "Block-level"),
    ]
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("running", "Running"),
        ("completed", "Completed"),
        ("failed", "Failed"),
    ]

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="scans",
    )
    method = models.CharField(max_length=10, choices=METHOD_CHOICES, default="file")
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="pending")
    total_files = models.IntegerField(default=0)
    total_size = models.BigIntegerField(default=0)
    duplicate_files = models.IntegerField(default=0)
    reclaimable_bytes = models.BigIntegerField(default=0)

    # Block-level scans only
    chunking = models.CharField(max_length=10, blank=True)  # "fixed" or "cdc"
    chunk_size = models.IntegerField(null=True, blank=True)  # in bytes
    total_chunks = models.IntegerField(default=0)
    unique_chunks = models.IntegerField(default=0)

    created_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Scan #{self.id} ({self.method})"


class DuplicateGroup(models.Model):
    scan = models.ForeignKey(
        ScanJob,
        on_delete=models.CASCADE,
        related_name="groups",
    )
    sha256 = models.CharField(max_length=64, db_index=True)
    file_size = models.BigIntegerField()
    copies = models.IntegerField()
    files = models.ManyToManyField(UploadedFile, related_name="duplicate_groups")

    class Meta:
        ordering = ["-file_size"]

    @property
    def reclaimable_bytes(self):
        # Keep one copy, the rest could be removed
        return self.file_size * (self.copies - 1)

    def __str__(self):
        return f"{self.copies} copies of {self.sha256[:10]}"


class ChunkRecord(models.Model):
    scan = models.ForeignKey(
        ScanJob,
        on_delete=models.CASCADE,
        related_name="chunks",
    )
    file = models.ForeignKey(
        UploadedFile,
        on_delete=models.CASCADE,
        related_name="chunk_records",
    )
    index = models.PositiveIntegerField()  # 0 for the first chunk of the file, 1 for the next...
    offset = models.BigIntegerField()  # where the chunk starts inside the file
    size = models.IntegerField()  # chunk size in bytes
    sha256 = models.CharField(max_length=64)

    class Meta:
        ordering = ["file", "index"]
        constraints = [
            models.UniqueConstraint(
                fields=["scan", "file", "index"], name="unique_chunk_position"
            ),
        ]
        indexes = [
            models.Index(fields=["scan", "sha256"]),
        ]

    def __str__(self):
        return f"{self.file_id} #{self.index} {self.sha256[:10]}"


def chunk_store_path(instance, filename):
    return f"chunk_store/user_{instance.owner.id}/{instance.sha256}"


class ChunkBlob(models.Model):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="chunk_blobs",
    )
    sha256 = models.CharField(max_length=64)
    size = models.PositiveIntegerField()
    data = models.FileField(upload_to=chunk_store_path)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["owner", "sha256"],
                name="unique_owner_chunk",
            ),
        ]
        indexes = [
            models.Index(
                fields=["owner", "sha256"],
                name="scans_chunk_owner_i_ac67ff_idx",
            ),
        ]

    def __str__(self):
        return f"{self.sha256[:10]} ({self.size} bytes)"