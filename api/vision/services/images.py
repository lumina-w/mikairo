"""Images of the vision: shrunk, without metadata, at most 300 KB each (flow 21)."""

from typing import Any

from django.db import transaction
from django.utils.translation import gettext_lazy as _
from PIL import Image

from core.errors import ApiError, ErrorCode
from core.images import MAX_UPLOAD_BYTES, flat_image, to_webp
from vision.models import Objective, Vision, VisionImage

MAX_IMAGES = 3
MAX_STORED_BYTES = 300_000
SIDES = (1280, 960, 640)
QUALITIES = (85, 70, 50)


def encode(data: bytes) -> bytes:
    """The largest version that fits in 300 KB."""

    def shrink(image: Image.Image) -> Image.Image:
        image.thumbnail((SIDES[0], SIDES[0]))
        return image

    image = flat_image(data, "image", shrink)
    content = b""
    for side in SIDES:
        image.thumbnail((side, side))
        for quality in QUALITIES:
            content = to_webp(image, quality)
            if len(content) <= MAX_STORED_BYTES:
                return content
    return content


def _content(upload: Any) -> bytes:
    if upload.size > MAX_UPLOAD_BYTES:
        raise ApiError(413, ErrorCode.PAYLOAD_TOO_LARGE, _("The image is too large."))
    return encode(upload.read())


def set_cover(vision: Vision, upload: Any) -> Vision:
    content = _content(upload)
    with transaction.atomic():
        remove_cover(vision)
        VisionImage.objects.create(user=vision.user, vision=vision, content=content)
        vision.save(update_fields=["updated_at"])  # so the devices pull it again
    return vision


@transaction.atomic
def remove_cover(vision: Vision) -> Vision:
    deleted, _rows = VisionImage.objects.filter(vision=vision, objective__isnull=True).delete()
    if deleted:
        vision.save(update_fields=["updated_at"])
    return vision


def add_image(objective: Objective, upload: Any) -> Objective:
    content = _content(upload)
    with transaction.atomic():
        objective.save(update_fields=["updated_at"])  # takes the row: serializes the count
        if objective.images.count() >= MAX_IMAGES:
            raise ApiError(
                422,
                ErrorCode.IMAGE_LIMIT_REACHED,
                _("An objective takes up to three images."),
                extra={"limit": MAX_IMAGES},
            )
        VisionImage.objects.create(
            user=objective.user, vision=objective.vision, objective=objective, content=content
        )
    return objective


def image_for(user: Any, image_id: Any) -> VisionImage:
    image = VisionImage.objects.filter(user=user, id=image_id).select_related("objective").first()
    if image is None:
        raise ApiError(404, ErrorCode.NOT_FOUND, _("Not found."))
    return image


@transaction.atomic
def delete_image(image: VisionImage) -> None:
    owner = image.objective or image.vision
    image.delete()
    owner.save(update_fields=["updated_at"])
