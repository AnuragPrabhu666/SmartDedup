from django.shortcuts import get_object_or_404
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .chunking import DEFAULT_CHUNK_SIZE
from .models import ScanJob
from .serializers import ScanDetailSerializer, ScanJobSerializer
from .services import (
    build_chunk_store,
    build_block_report,
    build_cleanup_preview,
    execute_cleanup,
    run_block_level_scan,
    run_file_level_scan,
    verify_chunk_store,
)

ALLOWED_CHUNK_SIZES = [4096, 16384, 65536, 262144]  # 4 KB, 16 KB, 64 KB, 256 KB


class ScanListCreateView(generics.ListCreateAPIView):
    serializer_class = ScanJobSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ScanJob.objects.filter(owner=self.request.user)

    def create(self, request, *args, **kwargs):
        method = request.data.get("method", "file")

        if method == "file":
            scan = run_file_level_scan(request.user)
        elif method == "block":
            chunk_size = request.data.get("chunk_size", DEFAULT_CHUNK_SIZE)
            if chunk_size not in ALLOWED_CHUNK_SIZES:
                return Response(
                    {"detail": f"chunk_size must be one of {ALLOWED_CHUNK_SIZES}."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            chunking = request.data.get("chunking", "fixed")
            if chunking not in ("fixed", "cdc"):
                return Response(
                    {"detail": 'chunking must be "fixed" or "cdc".'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            scan = run_block_level_scan(request.user, chunk_size, chunking)
        else:
            return Response(
                {"detail": 'method must be "file" or "block".'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(ScanJobSerializer(scan).data, status=status.HTTP_201_CREATED)


class ScanDetailView(generics.RetrieveAPIView):
    serializer_class = ScanDetailSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return ScanJob.objects.filter(owner=self.request.user).prefetch_related(
            "groups__files"
        )


class CleanupPreviewView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        scan = get_object_or_404(ScanJob, pk=pk, owner=request.user)
        return Response(build_cleanup_preview(scan))


class CleanupExecuteView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        scan = get_object_or_404(ScanJob, pk=pk, owner=request.user)
        if request.data.get("confirm") is not True:
            return Response(
                {"detail": 'Send {"confirm": true} to delete the duplicate files.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            return Response(execute_cleanup(scan))
        except ValueError as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_409_CONFLICT,
            )

class BlockReportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        scan = get_object_or_404(ScanJob, pk=pk, owner=request.user)
        if scan.method != "block":
            return Response(
                {"detail": "Only block-level scans have chunk details."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(build_block_report(scan))


class ChunkStoreView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        scan = get_object_or_404(ScanJob, pk=pk, owner=request.user)
        if scan.method != "block":
            return Response(
                {"detail": "Chunk store is only available for block-level scans."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(build_chunk_store(scan))


class ChunkStoreVerifyView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        scan = get_object_or_404(ScanJob, pk=pk, owner=request.user)
        if scan.method != "block":
            return Response(
                {"detail": "Chunk verification is only available for block-level scans."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(verify_chunk_store(scan))