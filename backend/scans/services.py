from collections import defaultdict
import hashlib

from django.core.files.base import ContentFile

from django.utils import timezone

from files.models import UploadedFile

from .chunking import DEFAULT_CHUNK_SIZE, cdc_chunks, fixed_size_chunks
from .models import ChunkBlob, ChunkRecord, DuplicateGroup, ScanJob

from django.db.models import Count, Q, Sum

def run_file_level_scan(user):
    scan = ScanJob.objects.create(owner=user, method="file", status="running")

    try:
        files = list(UploadedFile.objects.filter(owner=user).exclude(sha256=""))

        # Put files with the same SHA-256 fingerprint into the same bucket
        buckets = defaultdict(list)
        for f in files:
            buckets[f.sha256].append(f)

        duplicate_files = 0
        reclaimable_bytes = 0

        for sha256, same_files in buckets.items():
            if len(same_files) < 2:
                continue  # only one file has this fingerprint, so no duplicate

            size = same_files[0].size
            extra_copies = len(same_files) - 1

            group = DuplicateGroup.objects.create(
                scan=scan,
                sha256=sha256,
                file_size=size,
                copies=len(same_files),
            )
            group.files.set(same_files)

            duplicate_files += extra_copies
            reclaimable_bytes += size * extra_copies

        scan.total_files = len(files)
        scan.total_size = sum(f.size for f in files)
        scan.duplicate_files = duplicate_files
        scan.reclaimable_bytes = reclaimable_bytes
        scan.status = "completed"
    except Exception:
        scan.status = "failed"
        raise
    finally:
        scan.completed_at = timezone.now()
        scan.save()

    return scan

def build_cleanup_preview(scan):
    groups = []
    files_to_remove = 0
    bytes_to_reclaim = 0

    if scan.method == "block":
        buckets = defaultdict(list)
        for uploaded_file in UploadedFile.objects.filter(owner=scan.owner).exclude(sha256=""):
            buckets[uploaded_file.sha256].append(uploaded_file)
        duplicate_buckets = [
            (sha256, same_files)
            for sha256, same_files in buckets.items()
            if len(same_files) > 1
        ]
        preview_items = duplicate_buckets
    else:
        preview_items = [
            (group.sha256, list(group.files.all()))
            for group in scan.groups.prefetch_related("files")
        ]

    for sha256, same_files in preview_items:
        # Oldest upload first: that one is kept, the rest are removable
        files = sorted(same_files, key=lambda f: (f.uploaded_at, f.id))
        if len(files) < 2:
            continue  # nothing left to clean in this group

        keep, extras = files[0], files[1:]
        files_to_remove += len(extras)
        bytes_to_reclaim += sum(f.size for f in extras)

        groups.append(
            {
                "sha256": sha256,
                "keep": {"id": keep.id, "name": keep.original_name},
                "remove": [
                    {"id": f.id, "name": f.original_name, "size": f.size}
                    for f in extras
                ],
            }
        )

    return {
        "scan_id": scan.id,
        "files_to_remove": files_to_remove,
        "bytes_to_reclaim": bytes_to_reclaim,
        "groups": groups,
    }

def execute_cleanup(scan):
    # Build a fresh preview, so we only act on what exists right now
    preview = build_cleanup_preview(scan)
    if scan.method == "block":
        verification = verify_chunk_store(scan)
        if not verification["valid"]:
            raise ValueError("The chunk store could not verify all scanned files.")
    ids_to_remove = [f["id"] for g in preview["groups"] for f in g["remove"]]

    removed = 0
    reclaimed = 0
    for f in UploadedFile.objects.filter(id__in=ids_to_remove, owner=scan.owner):
        size = f.size
        f.file.delete(save=False)  # delete the real file from disk
        f.delete()  # delete the database record
        removed += 1
        reclaimed += size

    return {
        "scan_id": scan.id,
        "files_removed": removed,
        "bytes_reclaimed": reclaimed,
    }

def run_block_level_scan(user, chunk_size=DEFAULT_CHUNK_SIZE, chunking="fixed"):
    chunker = cdc_chunks if chunking == "cdc" else fixed_size_chunks

    scan = ScanJob.objects.create(
        owner=user,
        method="block",
        chunking=chunking,
        chunk_size=chunk_size,
        status="running",
    )

    try:
        chunk_sizes = {}  # fingerprint -> chunk size, one entry per distinct chunk
        files_with_chunk = defaultdict(set)  # fingerprint -> ids of files containing it
        total_chunks = 0
        total_bytes = 0
        files_scanned = 0

        for f in UploadedFile.objects.filter(owner=user):
            rows = []
            try:
                with f.file.open("rb") as handle:
                    for chunk in chunker(handle, chunk_size):
                        rows.append(ChunkRecord(scan=scan, file=f, **chunk))
            except FileNotFoundError:
                continue  # the file is missing from disk, so skip it

            ChunkRecord.objects.bulk_create(rows, batch_size=1000)
            files_scanned += 1

            for row in rows:
                total_chunks += 1
                total_bytes += row.size
                chunk_sizes[row.sha256] = row.size
                files_with_chunk[row.sha256].add(f.id)

        # A file counts as "sharing data" if any of its chunks also appears in another file
        sharing_files = set()
        for file_ids in files_with_chunk.values():
            if len(file_ids) > 1:
                sharing_files |= file_ids

        unique_bytes = sum(chunk_sizes.values())

        scan.total_files = files_scanned
        scan.total_size = total_bytes
        scan.total_chunks = total_chunks
        scan.unique_chunks = len(chunk_sizes)
        scan.duplicate_files = len(sharing_files)
        scan.reclaimable_bytes = total_bytes - unique_bytes
        build_chunk_store(scan)
        scan.status = "completed"
    except Exception:
        scan.status = "failed"
        raise
    finally:
        scan.completed_at = timezone.now()
        scan.save()

    return scan

def build_block_report(scan, limit=50, max_locations=20):
    chunks = ChunkRecord.objects.filter(scan=scan)

    # Fingerprints that appear more than once in this scan
    repeated = (
        chunks.values("sha256", "size")
        .annotate(occurrences=Count("id"))
        .filter(occurrences__gt=1)
        .order_by("-occurrences", "-size", "sha256")
    )
    repeated_groups = repeated.count()
    top = list(repeated[:limit])

    # Where each of those chunks sits
    wanted = [row["sha256"] for row in top]
    locations = {}
    for c in (
        chunks.filter(sha256__in=wanted)
        .select_related("file")
        .order_by("file__original_name", "index")
    ):
        locations.setdefault(c.sha256, []).append(
            {
                "file_id": c.file_id,
                "file": c.file.original_name,
                "index": c.index,
                "offset": c.offset,
            }
        )

    shared_chunks = [
        {
            "sha256": row["sha256"],
            "size": row["size"],
            "occurrences": row["occurrences"],
            "locations": locations.get(row["sha256"], [])[:max_locations],
        }
        for row in top
    ]

    # How much of each file is made of repeated chunks
    repeated_hashes = (
        chunks.values("sha256").annotate(n=Count("id")).filter(n__gt=1).values("sha256")
    )
    per_file = (
        chunks.values("file_id", "file__original_name")
        .annotate(
            total_chunks=Count("id"),
            total_bytes=Sum("size"),
            repeated_chunks=Count("id", filter=Q(sha256__in=repeated_hashes)),
            repeated_bytes=Sum("size", filter=Q(sha256__in=repeated_hashes)),
        )
        .order_by("file__original_name")
    )
    files = [
        {
            "id": row["file_id"],
            "name": row["file__original_name"],
            "total_chunks": row["total_chunks"],
            "total_bytes": row["total_bytes"] or 0,
            "repeated_chunks": row["repeated_chunks"],
            "repeated_bytes": row["repeated_bytes"] or 0,
        }
        for row in per_file
    ]

    return {
        "scan_id": scan.id,
        "chunk_size": scan.chunk_size,
        "total_chunks": scan.total_chunks,
        "unique_chunks": scan.unique_chunks,
        "repeated_groups": repeated_groups,
        "shown": len(shared_chunks),
        "shared_chunks": shared_chunks,
        "files": files,
    }


def build_chunk_store(scan):
    """Persist one copy of every distinct chunk found by a block scan."""
    blobs_created = 0
    blobs_existing = 0
    stored_bytes = 0

    hashes = (
        ChunkRecord.objects.filter(scan=scan)
        .values("sha256", "size")
        .distinct()
        .order_by("sha256")
    )

    for chunk_info in hashes:
        sha256 = chunk_info["sha256"]
        blob, created = ChunkBlob.objects.get_or_create(
            owner=scan.owner,
            sha256=sha256,
            defaults={"size": chunk_info["size"]},
        )
        if created:
            record = (
                ChunkRecord.objects.filter(scan=scan, sha256=sha256)
                .select_related("file")
                .first()
            )
            if record is None:
                blob.delete()
                continue

            try:
                with record.file.file.open("rb") as handle:
                    handle.seek(record.offset)
                    data = handle.read(record.size)
            except FileNotFoundError:
                blob.delete()
                continue

            actual_hash = hashlib.sha256(data).hexdigest()
            if actual_hash != sha256 or len(data) != record.size:
                blob.delete()
                raise ValueError("A chunk changed while the chunk store was being built.")

            blob.data.save(sha256, ContentFile(data), save=True)
            blobs_created += 1
        else:
            blobs_existing += 1
        stored_bytes += blob.size

    return {
        "scan_id": scan.id,
        "distinct_chunks": ChunkRecord.objects.filter(scan=scan).values("sha256").distinct().count(),
        "blobs_created": blobs_created,
        "blobs_existing": blobs_existing,
        "stored_bytes": stored_bytes,
    }


def verify_chunk_store(scan):
    """Verify that stored chunks can reproduce every scanned file byte-for-byte."""
    for uploaded_file in (
        UploadedFile.objects.filter(owner=scan.owner).filter(
            id__in=ChunkRecord.objects.filter(scan=scan).values("file_id")
        )
    ):
        records = ChunkRecord.objects.filter(scan=scan, file=uploaded_file).order_by("index")
        reconstructed = bytearray()

        for record in records:
            try:
                blob = ChunkBlob.objects.get(owner=scan.owner, sha256=record.sha256)
                with blob.data.open("rb") as handle:
                    data = handle.read()
            except (ChunkBlob.DoesNotExist, FileNotFoundError):
                return {
                    "scan_id": scan.id,
                    "valid": False,
                    "verified_files": 0,
                    "missing_chunks": 1,
                }

            if len(data) != record.size or hashlib.sha256(data).hexdigest() != record.sha256:
                return {
                    "scan_id": scan.id,
                    "valid": False,
                    "verified_files": 0,
                    "missing_chunks": 0,
                }
            reconstructed.extend(data)

        try:
            with uploaded_file.file.open("rb") as handle:
                original = handle.read()
        except FileNotFoundError:
            continue

        if bytes(reconstructed) != original:
            return {
                "scan_id": scan.id,
                "valid": False,
                "verified_files": 0,
                "missing_chunks": 0,
            }

    verified_files = ChunkRecord.objects.filter(scan=scan).values("file_id").distinct().count()
    return {
        "scan_id": scan.id,
        "valid": True,
        "verified_files": verified_files,
        "missing_chunks": 0,
    }