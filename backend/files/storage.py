from tempfile import SpooledTemporaryFile

from django.core.files import File
from django.core.files.storage import Storage
from vercel.blob.sync import (
    BlobNotFoundError,
    delete_blob,
    head_blob,
    put_blob,
    stream_blob,
)


class VercelBlobStorage(Storage):
    def _open(self, name, mode="rb"):
        if mode != "rb":
            raise ValueError(f"Vercel Blob does not support opening files in {mode!r} mode.")

        spool = SpooledTemporaryFile(max_size=8 * 1024 * 1024, mode="w+b")
        try:
            with stream_blob(name, access="private") as download:
                for chunk in download:
                    spool.write(chunk)
        except Exception:
            spool.close()
            raise

        spool.seek(0)
        return File(spool, name=name)

    def _save(self, name, content):
        size = getattr(content, "size", None)
        if size is None:
            raise ValueError("A known file size is required to upload to Vercel Blob.")

        result = put_blob(
            name,
            content.chunks(),
            access="private",
            content_length=size,
            content_type=getattr(content, "content_type", None),
        )
        return result.pathname

    def delete(self, name):
        if name:
            delete_blob(name)

    def exists(self, name):
        try:
            head_blob(name)
        except BlobNotFoundError:
            return False
        return True

    def size(self, name):
        return head_blob(name).size
