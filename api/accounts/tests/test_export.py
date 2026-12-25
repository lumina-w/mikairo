"""POST /me/export and GET /me/exports/{id}."""

import io
import json
import zipfile
from datetime import timedelta

import pytest
from django.core import mail
from django.utils import timezone

from accounts.models import DataExport, ExportStatus
from accounts.services.export import neutralize
from accounts.services.exports_cleanup import purge_expired_exports
from core.models import AuditAction, AuditLog

pytestmark = pytest.mark.django_db
KEY = {"HTTP_IDEMPOTENCY_KEY": "export-key-0001"}


def test_requires_idempotency_key(auth_client):
    response = auth_client.post("/api/v1/me/export")
    assert response.status_code == 422
    assert response.json()["code"] == "idempotency_key_required"


def test_export_is_built_and_downloadable(auth_client, user):
    response = auth_client.post("/api/v1/me/export", **KEY)
    assert response.status_code == 202
    export_id = response.json()["id"]
    export = DataExport.objects.get(id=export_id)
    assert export.status == ExportStatus.READY  # Celery runs eagerly in tests
    assert AuditLog.objects.filter(user=user, action=AuditAction.DATA_EXPORT).exists()
    assert "ready" in mail.outbox[-1].subject.lower()

    download = auth_client.get(f"/api/v1/me/exports/{export_id}")
    assert download.status_code == 200
    assert download["Content-Type"] == "application/zip"
    archive = zipfile.ZipFile(io.BytesIO(b"".join(download.streaming_content)))
    assert {"data.json", "profile.csv", "subcategories.csv", "habits.csv", "habit_logs.csv"} <= set(
        archive.namelist()
    )
    data = json.loads(archive.read("data.json"))
    assert data["profile"][0]["email"] == user.email


def test_same_key_replays_without_a_second_export(auth_client):
    first = auth_client.post("/api/v1/me/export", **KEY)
    second = auth_client.post("/api/v1/me/export", **KEY)
    assert first.json()["id"] == second.json()["id"]
    assert DataExport.objects.count() == 1


def test_same_key_with_another_body_is_refused(auth_client):
    auth_client.post("/api/v1/me/export", **KEY)
    response = auth_client.post("/api/v1/me/export", {"other": 1}, **KEY)
    assert response.status_code == 422
    assert response.json()["code"] == "idempotency_key_reused"


def test_pending_export_answers_202(auth_client, user):
    export = DataExport.objects.create(user=user)
    response = auth_client.get(f"/api/v1/me/exports/{export.id}")
    assert response.status_code == 202
    assert response.json()["status"] == "pending"


def test_expired_export_answers_410_and_is_cleaned(auth_client, user):
    auth_client.post("/api/v1/me/export", **KEY)
    export = DataExport.objects.get()
    export.expires_at = timezone.now() - timedelta(minutes=1)
    export.save()
    assert auth_client.get(f"/api/v1/me/exports/{export.id}").status_code == 410
    assert purge_expired_exports() == 1
    export.refresh_from_db()
    assert export.status == ExportStatus.EXPIRED and export.file_path == ""


def test_another_users_export_answers_404(auth_client, other_user):
    export = DataExport.objects.create(user=other_user)
    response = auth_client.get(f"/api/v1/me/exports/{export.id}")
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"


def test_export_rate_limit(auth_client, monkeypatch):
    from core.throttling import ScopedThrottle

    monkeypatch.setattr(
        ScopedThrottle, "THROTTLE_RATES", {**ScopedThrottle.THROTTLE_RATES, "export": "1/day"}
    )
    auth_client.post("/api/v1/me/export", HTTP_IDEMPOTENCY_KEY="first-key-001")
    response = auth_client.post("/api/v1/me/export", HTTP_IDEMPOTENCY_KEY="second-key-02")
    assert response.status_code == 429
    assert response.json()["code"] == "rate_limited"
    assert int(response["Retry-After"]) > 0


@pytest.mark.parametrize("value", ["=SUM(A1)", "+1", "-1", "@cmd", "\tx", "\rx"])
def test_csv_cells_are_neutralized(value):
    assert neutralize(value) == "'" + value


def test_plain_cells_are_untouched():
    assert neutralize("Drink water") == "Drink water"
    assert neutralize(3) == 3


class TestLatestExport:
    def test_none_answers_404(self, auth_client):
        response = auth_client.get("/api/v1/me/exports/latest")
        assert response.status_code == 404
        assert response.json()["code"] == "not_found"

    def test_answers_the_newest_export_as_json(self, auth_client, user):
        DataExport.objects.create(user=user, status=ExportStatus.FAILED)
        auth_client.post("/api/v1/me/export", **KEY)
        newest = DataExport.objects.order_by("-created_at").first()

        body = auth_client.get("/api/v1/me/exports/latest").json()

        assert body["id"] == str(newest.id)
        assert body["status"] == "ready"
        assert body["size_bytes"] > 0
        assert body["ready_at"] and body["expires_at"]

    def test_a_ready_export_past_its_link_reads_expired(self, auth_client, user):
        DataExport.objects.create(
            user=user,
            status=ExportStatus.READY,
            ready_at=timezone.now() - timedelta(days=4),
            expires_at=timezone.now() - timedelta(hours=1),
        )
        assert auth_client.get("/api/v1/me/exports/latest").json()["status"] == "expired"

    def test_another_persons_export_is_not_shown(self, auth_client, other_user):
        DataExport.objects.create(user=other_user)
        assert auth_client.get("/api/v1/me/exports/latest").status_code == 404
