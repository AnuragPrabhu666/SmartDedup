from rest_framework import serializers

from .models import DuplicateGroup, ScanJob


class DuplicateGroupSerializer(serializers.ModelSerializer):
    reclaimable_bytes = serializers.ReadOnlyField()
    files = serializers.SerializerMethodField()

    class Meta:
        model = DuplicateGroup
        fields = ("id", "sha256", "file_size", "copies", "reclaimable_bytes", "files")

    def get_files(self, obj):
        return [{"id": f.id, "name": f.original_name} for f in obj.files.all()]


class ScanJobSerializer(serializers.ModelSerializer):
    savings_percent = serializers.SerializerMethodField()

    class Meta:
        model = ScanJob
        fields = (
            "id", "method", "status", "total_files", "total_size",
            "duplicate_files", "reclaimable_bytes", "savings_percent",
            "chunking", "chunk_size", "total_chunks", "unique_chunks",
            "created_at", "completed_at",
        )
        read_only_fields = fields

    def get_savings_percent(self, obj):
        if obj.total_size == 0:
            return 0
        return round(obj.reclaimable_bytes / obj.total_size * 100, 1)


class ScanDetailSerializer(ScanJobSerializer):
    groups = DuplicateGroupSerializer(many=True, read_only=True)

    class Meta(ScanJobSerializer.Meta):
        fields = ScanJobSerializer.Meta.fields + ("groups",)
        read_only_fields = fields