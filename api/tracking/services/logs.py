"""Logs of a day (flow 08, R1, R13, R16)."""

from datetime import datetime, timedelta
from typing import Any

from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.enums import MeasureUnit
from core.errors import ApiError, ErrorCode
from core.models import lock_change_seq
from core.time import local_today
from habits.models import Habit
from habits.services.rules import Errors
from tracking.models import HabitLog, LogSource
from tracking.services.evaluation import evaluate_habit

CLOCK_SKEW = timedelta(hours=24)


def not_found() -> ApiError:
    return ApiError(404, ErrorCode.NOT_FOUND)


def clamp_updated_at(value: datetime | None) -> tuple[datetime, bool]:
    """R13: an `updated_at` more than 24 h ahead is replaced by server time."""
    now = timezone.now()
    if value is None:
        return now, False
    if value > now + CLOCK_SKEW:
        return now, True
    return value, False


def habit_of(user: Any, habit_id: Any, lock: bool = False) -> Habit:
    qs = Habit.objects.live().select_related("user").filter(user=user, id=habit_id)
    if lock:
        qs = qs.select_for_update(of=("self",))
    habit = qs.first()
    if habit is None:
        raise not_found()
    return habit


def ensure_open(habit: Habit) -> None:
    """New logs and sessions of an archived habit are refused (flow 08)."""
    if habit.is_archived:
        raise ApiError(
            422, ErrorCode.HABIT_ARCHIVED, _("This habit is archived. Unarchive it to log again.")
        )


def validate_log(
    habit: Habit, data: dict[str, Any], instance: HabitLog | None = None
) -> dict[str, Any]:
    """Normalize and validate a log payload; returns the values to store."""
    if habit.is_session_tracked:
        raise ApiError(
            422,
            ErrorCode.HABIT_TRACKED_BY_SESSIONS,
            _("Log time on this habit with a focus session."),
        )
    ensure_open(habit)
    errors = Errors()

    def pick(name: str) -> Any:
        return data[name] if name in data else getattr(instance, name, None)

    values = {name: pick(name) for name in ("local_date", "value", "extra_value", "moment")}
    source = pick("source")
    day = values["local_date"]
    today = local_today(habit.user)
    if day is not None and (day < habit.start_date or day > today + timedelta(days=1)):
        errors.add(
            "local_date", "out_of_range", _("Pick a day between the habit's start and tomorrow.")
        )
    value = values["value"]
    if habit.unit == MeasureUnit.YES_NO and value not in (0, 1):
        errors.add("value", "yes_no_value", _("Yes or no habits log 0 or 1."))
    if source == LogSource.SERVING and (habit.serving is None or value != habit.serving):
        errors.add("value", "serving_value", _("A serving log adds exactly one serving."))
    if values["extra_value"] is not None and habit.extra_unit is None:
        errors.add("extra_value", "not_allowed", _("This habit has no extra unit."))
    if values["moment"] is not None and values["moment"] not in (habit.moments or []):
        errors.add("moment", "not_allowed", _("Pick one of the habit's moments."))
    errors.raise_if_any()

    if not habit.repeatable:
        clash = HabitLog.objects.live().filter(habit=habit, local_date=day)
        if instance is not None:
            clash = clash.exclude(id=instance.id)
        if clash.exists():
            raise ApiError(
                409, ErrorCode.DAY_ALREADY_LOGGED, _("That day is already logged. Edit it instead.")
            )
    return values


def _replay(user: Any, log_id: Any) -> HabitLog | None:
    existing = HabitLog.objects.filter(id=log_id).first()
    if existing is not None and existing.user_id != user.id:
        raise not_found()
    return existing


def create_log(user: Any, data: dict[str, Any]) -> tuple[HabitLog, bool]:
    """Idempotent by the client id: a replay returns the stored row (R13)."""
    existing = _replay(user, data["id"])
    if existing is not None:
        return existing, False
    with transaction.atomic():
        lock_change_seq()  # before the row lock (ADR 0013, lock order)
        # The habit row lock serializes the one-log-a-day check (flow 08).
        habit = habit_of(user, data["habit"], lock=True)
        # A concurrent retry of the same id waited on that lock: it is a replay.
        existing = _replay(user, data["id"])
        if existing is not None:
            return existing, False
        values = validate_log(habit, data)
        updated_at, _skew = clamp_updated_at(data.get("updated_at"))
        log = HabitLog.objects.create(
            id=data["id"],
            user=user,
            habit=habit,
            source=data["source"],
            note=data.get("note"),
            client_created_at=data["client_created_at"],
            updated_at=updated_at,
            **values,
        )
        evaluate_habit(habit)
    return log, True


def update_log(log: HabitLog, data: dict[str, Any], updated_at: datetime | None = None) -> HabitLog:
    """REST edits stamp server time; sync passes the device instant (R13)."""
    with transaction.atomic():
        lock_change_seq()
        habit = habit_of(log.user, log.habit_id, lock=True)
        values = validate_log(habit, data, instance=log)
        for key, value in values.items():
            setattr(log, key, value)
        if "note" in data:
            log.note = data["note"]
        log.is_deleted = False
        log.updated_at = updated_at or timezone.now()
        log.save()
        evaluate_habit(habit)
    return log


def delete_log(log: HabitLog, updated_at: datetime | None = None) -> None:
    log.is_deleted = True
    log.updated_at = updated_at or timezone.now()
    log.save(update_fields=["is_deleted", "updated_at"])
    habit = Habit.objects.filter(id=log.habit_id).first()
    if habit is not None and habit.deleted_at is None:
        evaluate_habit(habit)
