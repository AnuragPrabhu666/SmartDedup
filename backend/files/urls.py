from django.urls import path

from .views import FileDetailView, FileDownloadView, FileListCreateView, ZipUploadView

urlpatterns = [
    path("", FileListCreateView.as_view(), name="file-list"),
    path("upload-zip/", ZipUploadView.as_view(), name="upload-zip"),
    path("<int:pk>/download/", FileDownloadView.as_view(), name="file-download"),
    path("<int:pk>/", FileDetailView.as_view(), name="file-detail"),
]