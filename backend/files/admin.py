from django.contrib import admin

from .models import UploadedFile


@admin.register(UploadedFile)
class UploadedFileAdmin(admin.ModelAdmin):
    list_display = ("original_name", "owner", "size", "sha256", "uploaded_at")
    list_filter = ("owner",)
    search_fields = ("original_name", "sha256")