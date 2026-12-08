from django.urls import path

from .views import (
    BlockReportView,
    CleanupExecuteView,
    CleanupPreviewView,
    ChunkStoreVerifyView,
    ChunkStoreView,
    ScanDetailView,
    ScanListCreateView,
)

urlpatterns = [
    path("", ScanListCreateView.as_view(), name="scan-list"),
    path("<int:pk>/", ScanDetailView.as_view(), name="scan-detail"),
    path("<int:pk>/blocks/", BlockReportView.as_view(), name="block-report"),
    path("<int:pk>/cleanup-preview/", CleanupPreviewView.as_view(), name="cleanup-preview"),
    path("<int:pk>/cleanup/", CleanupExecuteView.as_view(), name="cleanup"),
    path("<int:pk>/chunk-store/", ChunkStoreView.as_view(), name="chunk-store"),
    path("<int:pk>/chunk-store/verify/", ChunkStoreVerifyView.as_view(), name="chunk-store-verify"),
]