from django.urls import path

from .views import FileDetailView, FileListCreateView, ZipUploadView

urlpatterns = [
    path("", FileListCreateView.as_view(), name="file-list"),
    path("upload-zip/", ZipUploadView.as_view(), name="upload-zip"),
    path("<int:pk>/", FileDetailView.as_view(), name="file-detail"),
]