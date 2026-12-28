"""The profile photo (flow 04): checked, cropped to a square and re-encoded."""

from typing import Any

from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from PIL import ImageOps

from accounts.models import ProfilePhoto
from core.errors import ApiError, ErrorCode
from core.images import CONTENT_TYPE, MAX_SIDE, MAX_UPLOAD_BYTES, flat_image, to_webp

__all__ = ["CONTENT_TYPE", "MAX_SIDE", "photo_content", "remove_photo", "set_photo"]

MAX_BYTES = MAX_UPLOAD_BYTES
SIDE = 256


def encode(data: bytes) -> bytes:
    return to_webp(flat_image(data, "photo", lambda image: ImageOps.fit(image, (SIDE, SIDE))))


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
