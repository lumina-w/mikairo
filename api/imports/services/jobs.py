"""CSV habit import (R20): upload validates and previews, confirm creates."""

import csv
import hashlib
import io
from datetime import timedelta
from typing import Any

from django.conf import settings
from django.db import transaction
from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _

from core import audit
from core.enums import Frequency, LinkType, MeasureUnit
from core.errors import ApiError, ErrorCode
from core.models import lock_change_seq
from habits.serializers import HabitCreateSerializer
from habits.services.habits import create_habit, title_key
from imports.models import ImportJob, ImportStatus

HEADER = [
    "title",
    "description",
    "subcategory",
    "unit",
    "minimum",
    "target",
    "frequency",
    "schedule_days",
    "times_per_period",
    "reminders",
]
TEMPLATE = (
    ",".join(HEADER)
    + "\n# Drink water,,health.physical.hydration,milliliters,2000,3000,daily,"
    + "1;2;3;4;5;6;7,,09:00;15:00\n"
)
CSV_TYPES = {"text/csv", "application/csv", "text/plain", "application/vnd.ms-excel"}


def _decode(raw: bytes) -> str:
    try:
        return raw.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise ApiError(422, "import_invalid_encoding", _("The file must be UTF-8.")) from exc


def _read_rows(text: str) -> list[dict[str, str]]:
    lines = [
        line for line in text.splitlines() if line.strip() and not line.lstrip().startswith("#")
    ]
    reader = csv.reader(io.StringIO("\n".join(lines)))
    try:
        header = [cell.strip().lower() for cell in next(reader)]
    except StopIteration as exc:
        raise ApiError(422, "import_invalid_header", _("The header row is missing.")) from exc
    if header != HEADER:
        raise ApiError(
            422,
            "import_invalid_header",
            _("The header must be the one in the template."),
            extra={"expected": HEADER},
        )
    rows: list[dict[str, str]] = []
    for cells in reader:
        if len(rows) >= settings.IMPORT_MAX_ROWS:
            raise ApiError(
                422,
                "import_too_many_rows",
                _("At most %(max)s rows per file.") % {"max": settings.IMPORT_MAX_ROWS},
            )
        cells = (cells + [""] * len(HEADER))[: len(HEADER)]
        rows.append({name: cell.strip() for name, cell in zip(HEADER, cells, strict=True)})
    return rows


def _split(value: str) -> list[str]:
    return [part.strip() for part in value.split(";") if part.strip()]


class _DryRun(Exception):
    """Rolls back the habit a preview creates to run every habit rule."""


def _subcategory_id(key: str) -> Any:
    from categories.models import Subcategory

    found = Subcategory.objects.live().filter(user__isnull=True, key=key).first()
    return found.id if found else None


def _as_input(row: dict[str, str]) -> dict[str, Any]:
    data: dict[str, Any] = {
        "title": row["title"],
        "frequency": row["frequency"],
        "link_type": LinkType.FREE,
        "description": row["description"] or None,
    }
    for name in ("unit", "minimum", "target", "times_per_period"):
        if row[name]:
            data[name] = row[name]
    if row["subcategory"]:
        data["subcategory"] = _subcategory_id(row["subcategory"]) or row["subcategory"]
    if row["schedule_days"]:
        data["schedule_days"] = _split(row["schedule_days"])
    if row["reminders"]:
        data["reminders"] = [{"local_time": value} for value in _split(row["reminders"])]
    return data


def _flatten(errors: Any, prefix: str = "") -> list[tuple[str, str, str]]:
    """DRF error details as (field, code, message) triples."""
    out: list[tuple[str, str, str]] = []
    if isinstance(errors, dict):
        for name, value in errors.items():
            out.extend(_flatten(value, prefix or name))
    elif isinstance(errors, list):
        for value in errors:
            out.extend(_flatten(value, prefix))
    else:
        out.append((prefix or None, getattr(errors, "code", "invalid"), str(errors)))  # type: ignore[arg-type]
    return out


def validate_row(
    user: Any, row: dict[str, str], seen: set[tuple[Any, str]] | None = None
) -> tuple[dict[str, Any] | None, list[tuple[str, str, str]]]:
    """Every habit rule on one row, by creating it and rolling it back."""
    problems: list[tuple[str, str, str]] = []
    if row["subcategory"] and _subcategory_id(row["subcategory"]) is None:
        problems.append(("subcategory", "does_not_exist", str(_("Unknown subcategory key."))))
        return None, problems
    serializer = HabitCreateSerializer(data=_as_input(row))
    if not serializer.is_valid():
        return None, _flatten(serializer.errors)
    data = dict(serializer.validated_data)
    try:
        with transaction.atomic():
            create_habit(user, data)
            raise _DryRun
    except _DryRun:
        pass
    except ApiError as exc:
        if exc.errors:
            for name, items in exc.errors.items():
                problems.extend((name, item["code"], item["message"]) for item in items)
        else:
            field = "title" if exc.code == ErrorCode.HABIT_TITLE_TAKEN else None
            problems.append((field, exc.code, str(exc.detail or exc.code)))  # type: ignore[arg-type]
        return None, problems
    if seen is not None:
        key = (data["subcategory"], title_key(data["title"]))
        if key in seen:
            message = str(_("Another row of the file has this habit."))
            return None, [("title", ErrorCode.HABIT_TITLE_TAKEN, message)]
        seen.add(key)
    stored = {k: (str(v) if k == "subcategory" else v) for k, v in data.items()}
    stored["reminders"] = [
        {
            "local_time": r["local_time"].strftime("%H:%M"),
            "days": r.get("days"),
            "enabled": r.get("enabled", True),
        }
        for r in data.get("reminders", [])
    ]
    return stored, []


def _preview(number: int, row: dict[str, str], valid: bool) -> dict[str, Any]:
    def choice(value: str, allowed: set[str]) -> str | None:
        return value if value in allowed else None

    return {
        "row": number,
        "valid": valid,
        "title": row["title"] or None,
        "subcategory": row["subcategory"] or None,
        "unit": choice(row["unit"], set(MeasureUnit.values)),
        "frequency": choice(row["frequency"], set(Frequency.values)),
    }


def upload(user: Any, upload_file: Any) -> ImportJob:
    if upload_file.size > settings.IMPORT_MAX_BYTES:
        raise ApiError(413, ErrorCode.PAYLOAD_TOO_LARGE, _("The file can be at most 1 MB."))
    content_type = (upload_file.content_type or "").split(";")[0].strip().lower()
    if content_type not in CSV_TYPES:
        raise ApiError(415, ErrorCode.UNSUPPORTED_MEDIA_TYPE, _("Upload a CSV file."))
    raw = upload_file.read(settings.IMPORT_MAX_BYTES + 1)
    if len(raw) > settings.IMPORT_MAX_BYTES:
        raise ApiError(413, ErrorCode.PAYLOAD_TOO_LARGE, _("The file can be at most 1 MB."))
    if b"\x00" in raw:
        raise ApiError(415, ErrorCode.UNSUPPORTED_MEDIA_TYPE, _("Upload a CSV file."))
    rows = _read_rows(_decode(raw))
    errors: list[dict[str, Any]] = []
    preview: list[dict[str, Any]] = []
    valid_rows: list[dict[str, Any]] = []
    seen: set[tuple[Any, str]] = set()
    with translation.override(user.locale or settings.LANGUAGE_CODE):
        for number, row in enumerate(rows, start=1):
            data, problems = validate_row(user, row, seen)
            preview.append(_preview(number, row, data is not None))
            if data is None:
                errors.extend(
                    {"row": number, "field": field, "code": code, "message": message}
                    for field, code, message in problems
                )
            else:
                valid_rows.append({"row": number, "data": data})
    return ImportJob.objects.create(
        user=user,
        status=ImportStatus.VALIDATED if valid_rows else ImportStatus.FAILED,
        file_sha256=hashlib.sha256(raw).hexdigest(),
        total_rows=len(rows),
        valid_rows=len(valid_rows),
        errors=errors,
        preview=preview,
        rows=valid_rows,
        expires_at=timezone.now() + timedelta(hours=settings.IMPORT_TTL_HOURS),
    )


def confirm(user: Any, job: ImportJob, mode: str, request: Any = None) -> ImportJob:
    with transaction.atomic():
        lock_change_seq()  # before the row lock: confirm writes habits (ADR 0013)
        job = ImportJob.objects.select_for_update().get(pk=job.pk)
        if job.status == ImportStatus.CONFIRMED:
            raise ApiError(409, "import_already_confirmed", _("This import was already confirmed."))
        if job.expires_at <= timezone.now() or job.rows is None:
            raise ApiError(410, "import_expired", _("This import expired. Upload the file again."))
        if (mode == "all" and job.errors) or not job.rows:
            raise ApiError(
                422,
                "import_has_errors",
                _("Fix the rows with errors or import only the valid ones."),
            )
        created = []
        for item in job.rows:
            created.append(create_habit(user, dict(item["data"])).id)
        job.status = ImportStatus.CONFIRMED
        job.created_ids = created
        job.rows = None
        job.save(update_fields=["status", "created_ids", "rows", "updated_at"])
    audit.record(audit.AuditAction.IMPORT_CONFIRM, user=user, request=request)
    return job


def purge_expired_jobs() -> int:
    """Daily cleaner: drop the stored rows of expired jobs, then old jobs."""
    now = timezone.now()
    cleared = ImportJob.objects.filter(expires_at__lte=now, rows__isnull=False).update(rows=None)
    deleted, _rows = ImportJob.objects.filter(expires_at__lte=now - timedelta(days=30)).delete()
    return cleared + deleted
