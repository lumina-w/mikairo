"""Flow 04: the profile photo."""

import io
import zipfile

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework.test import APIClient

from accounts.models import ProfilePhoto
from accounts.services import photo as photo_service

pytestmark = pytest.mark.django_db
URL = "/api/v1/me/photo"


def picture(fmt="JPEG", size=(600, 400), mode="RGB", **options) -> bytes:
    output = io.BytesIO()
    Image.new(mode, size, "red").save(output, fmt, **options)
    return output.getvalue()


def put(client, data: bytes, name="photo.jpg"):
    return client.put(URL, {"photo": SimpleUploadedFile(name, data)}, format="multipart")


@pytest.mark.parametrize("fmt", ["JPEG", "PNG", "WEBP"])
def test_a_photo_becomes_a_square_webp(auth_client, fmt):
    assert auth_client.get("/api/v1/me").json()["photo_url"] is None
    response = put(auth_client, picture(fmt))
    assert response.status_code == 200
    served = auth_client.get(response.json()["photo_url"])
    assert served["Content-Type"] == "image/webp"
    assert served["Cache-Control"] == "no-store"
    image = Image.open(io.BytesIO(served.content))
    assert (image.format, image.size) == ("WEBP", (256, 256))


def test_the_metadata_is_dropped(auth_client):
    exif = Image.Exif()
    exif[0x010F] = "SecretCamera"
    put(auth_client, picture(exif=exif))
    content = auth_client.get(URL).content
    assert b"SecretCamera" not in content
    assert not Image.open(io.BytesIO(content)).getexif()


def test_a_transparent_image_gets_a_white_background(auth_client):
    output = io.BytesIO()
    Image.new("RGBA", (50, 50), (0, 0, 0, 0)).save(output, "PNG")
    put(auth_client, output.getvalue())
    image = Image.open(io.BytesIO(auth_client.get(URL).content)).convert("RGB")
    assert min(image.getpixel((128, 128))) > 250


@pytest.mark.parametrize(
    "data",
    [
        b"<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>",
        picture("GIF"),
        picture()[:200],
        picture("PNG", size=(photo_service.MAX_SIDE + 1, 1)),
    ],
    ids=["svg", "gif", "truncated", "too-wide"],
)
def test_anything_else_is_refused(auth_client, data):
    response = put(auth_client, data)
    assert response.status_code == 400
    assert response.json()["errors"]["photo"][0]["code"] == "invalid_image"
    assert not ProfilePhoto.objects.exists()


def test_a_large_file_is_refused(auth_client, monkeypatch):
    monkeypatch.setattr(photo_service, "MAX_BYTES", 10)
    response = put(auth_client, picture())
    assert (response.status_code, response.json()["code"]) == (413, "payload_too_large")


def test_a_new_photo_changes_the_url_and_removing_it_clears_it(auth_client):
    first = put(auth_client, picture()).json()["photo_url"]
    assert put(auth_client, picture("PNG")).json()["photo_url"] != first
    assert auth_client.delete(URL).json()["photo_url"] is None
    assert auth_client.delete(URL).status_code == 200
    assert auth_client.get(URL).status_code == 404


def test_each_person_reads_only_their_own(auth_client, other_user):
    put(auth_client, picture())
    other = APIClient()
    assert other.get(URL).status_code == 401
    other.force_login(other_user)
    assert other.get(URL).status_code == 404


def test_the_export_carries_the_photo(auth_client):
    put(auth_client, picture())
    export = auth_client.post("/api/v1/me/export", HTTP_IDEMPOTENCY_KEY="photo-export-0001").json()
    download = auth_client.get(f"/api/v1/me/exports/{export['id']}")
    archive = zipfile.ZipFile(io.BytesIO(b"".join(download.streaming_content)))
    assert archive.read("profile-photo.webp") == auth_client.get(URL).content


def test_the_purge_deletes_the_photo(auth_client, user):
    put(auth_client, picture())
    user.delete()
    assert not ProfilePhoto.objects.exists()
