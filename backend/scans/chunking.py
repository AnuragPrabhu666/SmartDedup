import hashlib
import random

DEFAULT_CHUNK_SIZE = 64 * 1024  # 64 KB = 65,536 bytes


def fixed_size_chunks(file_obj, chunk_size=DEFAULT_CHUNK_SIZE):
    """Read a file piece by piece and describe every chunk."""
    offset = 0
    index = 0
    while True:
        data = file_obj.read(chunk_size)
        if not data:  # nothing left to read, the file is finished
            break
        yield {
            "index": index,
            "offset": offset,
            "size": len(data),
            "sha256": hashlib.sha256(data).hexdigest(),
        }
        offset += len(data)
        index += 1


# ---- Content-defined chunking (CDC) ----

MASK64 = (1 << 64) - 1

# A table of 256 random numbers, one per possible byte value.
# It is seeded so it is identical on every run and every computer.
_rng = random.Random(1234)
GEAR = [_rng.getrandbits(64) for _ in range(256)]


def _find_cut(buf, min_size, max_size, mask):
    """Return how many bytes of buf make up the next chunk."""
    if len(buf) <= min_size:
        return len(buf)

    limit = min(len(buf), max_size)
    h = 0
    for i in range(min_size, limit):
        # Rolling fingerprint: older bytes are pushed out by the left shift
        h = ((h << 1) + GEAR[buf[i]]) & MASK64
        if (h & mask) == 0:  # the special pattern, so cut here
            return i + 1
    return limit


def cdc_chunks(file_obj, avg_size=DEFAULT_CHUNK_SIZE, read_size=1024 * 1024):
    """Cut a file where its own content says to, and describe every chunk."""
    min_size = avg_size // 4
    max_size = avg_size * 4
    bits = avg_size.bit_length() - 1  # avg_size is a power of two, e.g. 65536 -> 16
    mask = ((1 << bits) - 1) << (64 - bits)  # look at the top `bits` bits

    buf = bytearray()
    offset = 0
    index = 0
    finished = False

    while True:
        # Keep enough data in the buffer to find the next cut
        while len(buf) < max_size and not finished:
            more = file_obj.read(read_size)
            if more:
                buf += more
            else:
                finished = True
        if not buf:
            break

        cut = _find_cut(buf, min_size, max_size, mask)
        data = bytes(buf[:cut])
        del buf[:cut]

        yield {
            "index": index,
            "offset": offset,
            "size": len(data),
            "sha256": hashlib.sha256(data).hexdigest(),
        }
        offset += len(data)
        index += 1