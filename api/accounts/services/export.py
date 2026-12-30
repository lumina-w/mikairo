"""Data export (POST /me/export): JSON plus one CSV per section, in a ZIP."""

import csv
import io
import json
import logging
import zipfile
from datetime import timedelta
from typing import Any

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from accounts.models import DataExport, ExportStatus
from accounts.services.email_change import pending_email
from accounts.services.mail import send_user_email
from accounts.services.photo import photo_content
from core import registry
from core.audit import record
from core.enums import NotificationType
from core.models import AuditAction
from notifications.services.receivers import notify

logger = logging.getLogger(__name__)

FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")
# A pending export this old lost its job (a worker restart): a new request replaces it.
PENDING_STALE_AFTER = timedelta(hours=1)


def neutralize(value: Any) -> Any:
    """Prevent CSV formula injection: text starting with a formula char gets a quote."""
    if isinstance(value, str) and value.startswith(FORMULA_PREFIXES):
        return "'" + value
    return value


def export_profile(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "email": user.email,
            "pending_email": pending_email(user),
            "display_name": user.display_name,
            "locale": user.locale,
            "timezone": user.timezone,
            "week_start_day": user.week_start_day,
            "theme": user.theme,
            "privacy_policy_version": user.privacy_policy_version,
            "privacy_accepted_at": user.privacy_accepted_at,
            "sensitive_data_consent_at": user.sensitive_data_consent_at,
            "birth_date": user.birth_date,
            "photo_updated_at": user.photo_updated_at,
            "google_profile_fields": ",".join(user.google_profile_fields),
            "onboarding_completed_at": user.onboarding_completed_at,
            "notify_focus_phase_end": user.notify_focus_phase_end,
            "notify_reports": user.notify_reports,
            "default_focus_preset_id": user.default_focus_preset_id,
            "created_at": user.created_at,
        }
    ]


def request_export(user: Any, request: Any = None) -> tuple[DataExport, bool]:
    """Queue an export, or answer the one still pending (flow 05, decision 3).
    Returns the export and whether it was created. A pending export older than
    `PENDING_STALE_AFTER` lost its job and is marked failed."""
    with transaction.atomic():
        # The user row serializes concurrent requests, so two never both create.
        get_user_model().objects.select_for_update().only("id").get(pk=user.pk)
        pending = DataExport.objects.filter(user=user, status=ExportStatus.PENDING).first()
        if pending is not None:
            if pending.created_at > timezone.now() - PENDING_STALE_AFTER:
                return pending, False
            pending.status = ExportStatus.FAILED
            pending.save(update_fields=["status", "updated_at"])
        export = DataExport.objects.create(user=user)
        record(AuditAction.DATA_EXPORT, user=user, request=request)
    from accounts.tasks import build_data_export

    build_data_export.delay(str(export.id))
    return export, True


def _csv_bytes(rows: list[dict[str, Any]]) -> bytes:
    buffer = io.StringIO()
    if rows:
        writer = csv.DictWriter(buffer, fieldnames=list(rows[0].keys()), extrasaction="ignore")
        writer.writeheader()
        for row in rows:
            writer.writerow({k: neutralize("" if v is None else str(v)) for k, v in row.items()})
    return buffer.getvalue().encode("utf-8-sig")


def build_export(export_id: str) -> DataExport:
    export = DataExport.objects.select_related("user").get(id=export_id)
    if export.status != ExportStatus.PENDING:
        return export
    user = export.user
    try:
        sections = {name: func(user) for name, func in sorted(registry.exporters().items())}
        directory = settings.EXPORT_STORAGE_PATH / str(user.id)
        directory.mkdir(parents=True, exist_ok=True)
        path = directory / f"{export.id}.zip"
        with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            archive.writestr(
                "data.json", json.dumps(sections, default=str, ensure_ascii=False, indent=2)
            )
            for name, rows in sections.items():
                archive.writestr(f"{name}.csv", _csv_bytes(rows))
            if photo := photo_content(user):
                archive.writestr("profile-photo.webp", photo)
            for files in registry.file_exporters():
                for name, content in files(user):
                    archive.writestr(name, content)
        now = timezone.now()
        export.file_path = str(path)
        export.size_bytes = path.stat().st_size
        export.status = ExportStatus.READY
        export.ready_at = now
        export.expires_at = now + timedelta(hours=settings.EXPORT_LINK_TTL_HOURS)
        export.save()
    except Exception:
        logger.exception("export_failed", extra={"export_id": str(export.id)})
        export.status = ExportStatus.FAILED
        export.save(update_fields=["status", "updated_at"])
        return export
    notify(
        user.id,
        NotificationType.EXPORT_READY,
        {"export_id": str(export.id), "expires_at": export.expires_at.isoformat()},
    )
    try:
        send_user_email(user, "export_ready", {"export": export})
    except Exception:
        logger.exception("export_email_failed")
    return export
