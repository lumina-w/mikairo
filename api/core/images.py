"""User images: checked and re-encoded, never stored as they came."""

import io
from collections.abc import Callable
from typing import Any

from django.utils.translation import gettext_lazy as _
from PIL import Image, ImageOps

from core.errors import ApiError, field_error

CONTENT_TYPE = "image/webp"
FORMATS = ("JPEG", "PNG", "WEBP")
MAX_UPLOAD_BYTES = 900_000  # under the 1 MB body limit of nginx
MAX_SIDE = 4096


def invalid_image(field: str) -> ApiError:
    return field_error(field, "invalid_image", _("Choose a JPG, PNG or WebP image."))


def flat_image(data: bytes, field: str, fit: Callable[[Image.Image], Image.Image]) -> Image.Image:
    """The pixels alone, upright, sized by `fit`, on white: no metadata (a photo
    can carry its GPS position) and nothing else the upload had inside."""
    try:
        with Image.open(io.BytesIO(data), formats=FORMATS) as image:
            if max(image.size) > MAX_SIDE:  # read from the header, before decoding
                raise invalid_image(field)
            sized = fit(ImageOps.exif_transpose(image).convert("RGBA"))
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError) as error:
        raise invalid_image(field) from error
    flat = Image.new("RGB", sized.size, "white")
    flat.paste(sized, mask=sized.getchannel("A"))
    return flat


def to_webp(image: Any, quality: int = 85) -> bytes:
    output = io.BytesIO()
    image.save(output, "WEBP", quality=quality)
    return output.getvalue()
