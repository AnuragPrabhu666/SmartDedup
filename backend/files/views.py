import hashlib
import os
import zipfile

from django.core.files.base import ContentFile
from django.http import FileResponse
from rest_framework import generics, permissions, status
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import UploadedFile
from .serializers import UploadedFileSerializer


class FileListCreateView(generics.ListCreateAPIView):
    serializer_class = UploadedFileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return UploadedFile.objects.filter(owner=self.request.user)


class FileDetailView(generics.RetrieveDestroyAPIView):
    serializer_class = UploadedFileSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return UploadedFile.objects.filter(owner=self.request.user)

    def perform_destroy(self, instance):
        instance.file.delete(save=False)  # remove the real file from disk
        instance.delete()  # remove the database record


class FileDownloadView(generics.GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return UploadedFile.objects.filter(owner=self.request.user)

    def get(self, request, pk):
        uploaded_file = self.get_object()
        uploaded_file.file.open("rb")
        return FileResponse(
            uploaded_file.file,
            as_attachment=True,
            filename=uploaded_file.original_name,
            content_type="application/octet-stream",
        )


class ZipUploadView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser]

    def post(self, request):
        zip_file = request.FILES.get("file")
        if zip_file is None:
            return Response(
                {"detail": "No file was sent."}, status=status.HTTP_400_BAD_REQUEST
            )
        if not zipfile.is_zipfile(zip_file):
            return Response(
                {"detail": "This is not a valid ZIP file."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        created = []
        with zipfile.ZipFile(zip_file) as zf:
            for info in zf.infolist():
                name = os.path.basename(info.filename)
                # skip folders, empty names and hidden files like .DS_Store
                if info.is_dir() or not name or name.startswith("."):
                    continue
                data = zf.read(info)
                record = UploadedFile(
                    owner=request.user,
                    original_name=name,
                    size=len(data),
                    sha256=hashlib.sha256(data).hexdigest(),
                )
                record.file.save(name, ContentFile(data))
                created.append(record)

        serializer = UploadedFileSerializer(
            created, many=True, context={"request": request}
        )
        return Response(
            {"count": len(created), "files": serializer.data},
            status=status.HTTP_201_CREATED,
        )