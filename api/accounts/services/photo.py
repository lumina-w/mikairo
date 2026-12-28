"""The profile photo (flow 04): checked, cropped to a square and re-encoded."""

import io
from typing import Any

from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from PIL import Image, ImageOps

from accounts.models import ProfilePhoto
from core.errors import ApiError, ErrorCode, field_error

CONTENT_TYPE = "image/webp"
FORMATS = ("JPEG", "PNG", "WEBP")
MAX_BYTES = 900_000  # under the 1 MB body limit of nginx
MAX_SIDE = 4096
SIDE = 256


def _invalid() -> ApiError:
    return field_error("photo", "invalid_image", _("Choose a JPG, PNG or WebP image."))


def encode(data: bytes) -> bytes:
    """A new file from the pixels alone: no metadata (a photo can carry its GPS
    position) and nothing else the upload had inside."""
    try:
        with Image.open(io.BytesIO(data), formats=FORMATS) as image:
            if max(image.size) > MAX_SIDE:  # read from the header, before decoding
                raise _invalid()
            square = ImageOps.fit(ImageOps.exif_transpose(image).convert("RGBA"), (SIDE, SIDE))
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError) as error:
        raise _invalid() from error
    flat = Image.new("RGB", square.size, "white")
    flat.paste(square, mask=square.getchannel("A"))
    output = io.BytesIO()
    flat.save(output, "WEBP", quality=85)
    return output.getvalue()


def set_photo(user: Any, upload: Any) -> Any:
    if upload.size > MAX_BYTES:
        raise ApiError(413, ErrorCode.PAYLOAD_TOO_LARGE, _("The photo is too large."))
    content = encode(upload.read())
    with transaction.atomic():
        ProfilePhoto.objects.update_or_create(user=user, defaults={"content": content})
        user.photo_updated_at = timezone.now()
        user.save(update_fields=["photo_updated_at", "updated_at"])
    return user


def remove_photo(user: Any) -> Any:
    with transaction.atomic():
        ProfilePhoto.objects.filter(user=user).delete()
        if user.photo_updated_at is not None:
            user.photo_updated_at = None
            user.save(update_fields=["photo_updated_at", "updated_at"])
    return user


def photo_content(user: Any) -> bytes | None:
    content = ProfilePhoto.objects.filter(user=user).values_list("content", flat=True).first()
    return None if content is None else bytes(content)
