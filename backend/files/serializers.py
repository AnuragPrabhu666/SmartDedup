import hashlib

from django.urls import reverse
from rest_framework import serializers

from .models import UploadedFile


class AuthenticatedFileField(serializers.FileField):
    def to_representation(self, value):
        if not value:
            return None

        url = reverse("file-download", kwargs={"pk": value.instance.pk})
        request = self.context.get("request")
        return request.build_absolute_uri(url) if request else url


def calculate_sha256(uploaded_file):
    hasher = hashlib.sha256()
    for chunk in uploaded_file.chunks():
        hasher.update(chunk)
    uploaded_file.seek(0)  # go back to the start so the file can still be saved
    return hasher.hexdigest()


class UploadedFileSerializer(serializers.ModelSerializer):
    file = AuthenticatedFileField()

    class Meta:
        model = UploadedFile
        fields = ("id", "file", "original_name", "size", "sha256", "uploaded_at")
        read_only_fields = ("id", "original_name", "size", "sha256", "uploaded_at")

    def create(self, validated_data):
        uploaded = validated_data["file"]
        validated_data["original_name"] = uploaded.name
        validated_data["size"] = uploaded.size
        validated_data["sha256"] = calculate_sha256(uploaded)
        validated_data["owner"] = self.context["request"].user
        return super().create(validated_data)