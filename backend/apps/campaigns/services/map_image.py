"""The picture a manager uploads for the campaign's map (William, 30 Nov 2026).

The app keeps no files, so the picture lives in the database: its bytes in `CampaignMapImage`, its facts (hash, type,
size) on the map row, so reading the map never loads the bytes. The page resizes and compresses it before sending
(WebP, at most 2048 px a side and about 1.5 MB); the server takes a WebP, PNG or JPEG of at most 2 MB, checks it is
the image it says it is by its first bytes, and serves it back by its hash, which is also its ETag. Uploading makes it
the map's picture; removing it puts the app's art back.
"""

import hashlib
from typing import Any

from django.db import transaction

from ..errors import CampaignError
from ..models import (
    IMAGE,
    MAP_IMAGE_TYPES,
    MAX_MAP_IMAGE_BYTES,
    MAX_MAP_IMAGE_SIDE,
    MORDHEIM_ART,
    CampaignMap,
    CampaignMapImage,
)

TOO_BIG = "The image is over 2 MB: pick a smaller one."
NOT_AN_IMAGE = "Upload a WebP, PNG or JPEG image."
BAD_SIZE = f"Send the image's width and height, from 1 to {MAX_MAP_IMAGE_SIDE} pixels."


def image_type(data: bytes) -> str | None:
    """The image's type by its first bytes (WebP, PNG or JPEG), None for anything else."""
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    return None


def _refuse(message: str, code: str) -> CampaignError:
    return CampaignError(message, code=code, fields={"image": [message]})


def _side(value: Any) -> int:
    try:
        side = int(value)
    except (TypeError, ValueError):
        side = 0
    if not 1 <= side <= MAX_MAP_IMAGE_SIDE:
        raise _refuse(BAD_SIZE, "map_image_size")
    return side


def store_image(found: CampaignMap, data: bytes, declared: str, width: Any, height: Any, by: Any) -> CampaignMap:
    """The map's picture is this image now (replacing one uploaded before), and the map shows it."""
    if len(data) > MAX_MAP_IMAGE_BYTES:
        raise _refuse(TOO_BIG, "map_image_too_big")
    kind = image_type(data)
    if kind is None or kind not in MAP_IMAGE_TYPES or declared.split(";")[0].strip() != kind:
        raise _refuse(NOT_AN_IMAGE, "map_image_type")
    sides = _side(width), _side(height)
    with transaction.atomic():
        CampaignMapImage.objects.update_or_create(map=found, defaults={"data": data, "uploaded_by": by})
        found.image_hash = hashlib.sha256(data).hexdigest()
        found.image_type = kind
        found.image_width, found.image_height = sides
        found.background = IMAGE
        found.save(
            update_fields=["image_hash", "image_type", "image_width", "image_height", "background", "updated_at"]
        )
    return found


def remove_image(found: CampaignMap) -> CampaignMap:
    """The uploaded picture goes (its bytes are deleted: nothing else points to them), and the app's art is back."""
    with transaction.atomic():
        CampaignMapImage.objects.filter(map=found).delete()
        found.image_hash, found.image_type = "", ""
        found.image_width = found.image_height = None
        if found.background == IMAGE:
            found.background = MORDHEIM_ART
        found.save(
            update_fields=["image_hash", "image_type", "image_width", "image_height", "background", "updated_at"]
        )
    return found


def image_bytes(found: CampaignMap) -> bytes | None:
    """The uploaded picture's bytes, None when there is none (one query)."""
    row = CampaignMapImage.objects.filter(map=found).only("data").first()
    return bytes(row.data) if row is not None else None
