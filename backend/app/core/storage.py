"""Saving uploaded files on the server's disk (settings.UPLOAD_DIR).

Every file is checked by its first bytes (not by its name), images are re-encoded as WebP
(which also drops hidden data such as GPS location), and the stored name is random."""

import io
import secrets
from dataclasses import dataclass
from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.config import settings
from app.core.errors import BadRequest

# kind -> (public?, allowed groups). Public files can be opened by anyone who has the link.
KINDS: dict[str, tuple[bool, frozenset[str]]] = {
    "avatar": (True, frozenset({"image"})),
    "logo": (True, frozenset({"image"})),
    "office_photo": (True, frozenset({"image"})),
    "showcase": (True, frozenset({"image"})),
    "event_photo": (True, frozenset({"image"})),
    "cover": (True, frozenset({"image"})),
    "content_image": (True, frozenset({"image"})),
    "certificate": (False, frozenset({"image", "pdf"})),
    "education_doc": (False, frozenset({"image", "pdf"})),
    "cv": (False, frozenset({"pdf", "docx"})),
    "registration_doc": (False, frozenset({"image", "pdf"})),
    "authorization_letter": (False, frozenset({"image", "pdf"})),
    "attachment": (False, frozenset({"image", "pdf", "docx"})),
}

MAX_IMAGE_SIDE = 1600
CONTENT_TYPES = {
    "image": "image/webp",
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}
EXTENSIONS = {"image": "webp", "pdf": "pdf", "docx": "docx"}


@dataclass(frozen=True)
class StoredFile:
    stored_name: str
    content_type: str
    size_bytes: int
    is_public: bool


def upload_root() -> Path:
    root = Path(settings.UPLOAD_DIR).resolve()
    root.mkdir(parents=True, exist_ok=True)
    return root


def sniff(data: bytes) -> str | None:
    """'image', 'pdf' or 'docx' from the file's first bytes; None for anything else."""
    if data.startswith(b"%PDF-"):
        return "pdf"
    if data.startswith(
        (b"\x89PNG\r\n\x1a\n", b"\xff\xd8\xff", b"GIF87a", b"GIF89a")
    ) or (data[:4] == b"RIFF" and data[8:12] == b"WEBP"):
        return "image"
    if data.startswith(b"PK\x03\x04") and b"word/" in data[:4000]:
        return "docx"
    return None


def _to_webp(data: bytes) -> bytes:
    try:
        with Image.open(io.BytesIO(data)) as img:
            img = ImageOps.exif_transpose(img)
            if img.mode not in ("RGB", "RGBA"):
                img = img.convert("RGBA" if "A" in img.getbands() else "RGB")
            img.thumbnail((MAX_IMAGE_SIDE, MAX_IMAGE_SIDE))
            out = io.BytesIO()
            img.save(out, "WEBP", quality=82, method=4)
            return out.getvalue()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise BadRequest(
            "This image could not be read. Try a JPG or PNG file."
        ) from exc


def store(kind: str, data: bytes) -> StoredFile:
    if kind not in KINDS:
        raise BadRequest("Unknown file type.")
    if not data:
        raise BadRequest("The file is empty.")
    if len(data) > settings.MAX_UPLOAD_MB * 1024 * 1024:
        raise BadRequest(
            f"The file is too big. The limit is {settings.MAX_UPLOAD_MB} MB."
        )
    is_public, allowed = KINDS[kind]
    group = sniff(data)
    if group is None or group not in allowed:
        names = {"image": "JPG/PNG/WebP", "pdf": "PDF", "docx": "Word (DOCX)"}
        raise BadRequest(
            "Only "
            + ", ".join(names[g] for g in sorted(allowed))
            + " files are allowed here."
        )
    if group == "image":
        data = _to_webp(data)
    name = f"{secrets.token_urlsafe(24)}.{EXTENSIONS[group]}"
    (upload_root() / name).write_bytes(data)
    return StoredFile(
        stored_name=name,
        content_type=CONTENT_TYPES[group],
        size_bytes=len(data),
        is_public=is_public,
    )


def path_of(stored_name: str) -> Path:
    path = (upload_root() / stored_name).resolve()
    if path.parent != upload_root():
        raise BadRequest("Invalid file.")
    return path


def remove(stored_name: str) -> None:
    path_of(stored_name).unlink(missing_ok=True)
