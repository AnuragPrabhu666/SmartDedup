import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models

import scans.models


class Migration(migrations.Migration):
    dependencies = [
        ("scans", "0002_scanjob_chunk_size_scanjob_chunking_and_more"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="ChunkBlob",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("sha256", models.CharField(max_length=64)),
                ("size", models.PositiveIntegerField()),
                (
                    "data",
                    models.FileField(
                        upload_to=scans.models.chunk_store_path,
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "owner",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="chunk_blobs",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
        ),
        migrations.AddConstraint(
            model_name="chunkblob",
            constraint=models.UniqueConstraint(
                fields=("owner", "sha256"),
                name="unique_owner_chunk",
            ),
        ),
        migrations.AddIndex(
            model_name="chunkblob",
            index=models.Index(
                fields=["owner", "sha256"],
                name="scans_chunk_owner_i_ac67ff_idx",
            ),
        ),
    ]
