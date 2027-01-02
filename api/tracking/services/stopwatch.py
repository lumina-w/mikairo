"""Stopwatch of free habits measured in minutes (flow 09, R28)."""

from datetime import datetime
from typing import Any

from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.enums import LinkType, MeasureUnit
from core.errors import ApiError, ErrorCode
from core.models import lock_change_seq
from core.time import local_today
from habits.models import Habit
from habits.services.rules import Errors
from tracking.models import OPEN_STOPWATCH, HabitLog, LogSource, StopwatchRun, StopwatchStatus
from tracking.services.logs import CLOCK_SKEW, create_log, ensure_open, habit_of, not_found


def is_timed(habit: Habit) -> bool:
    """A free habit whose unit or extra unit is minutes."""
    return habit.link_type == LinkType.FREE and MeasureUnit.MINUTES in (
        habit.unit,
        habit.extra_unit,
    )


def measured_minutes(seconds: float) -> int:
    """Nearest minute, half up, at least 1."""
    return max(1, int(seconds // 60 + (1 if seconds % 60 >= 30 else 0)))


def _closed() -> ApiError:
    return ApiError(409, ErrorCode.STOPWATCH_CLOSED, _("This stopwatch is already closed."))


def _check_habit(habit: Habit, day: Any) -> None:
    if not is_timed(habit):
        raise ApiError(
            422,
            ErrorCode.STOPWATCH_NOT_ALLOWED,
            _("The stopwatch times free habits measured in minutes."),
        )
    ensure_open(habit)
    if (
        not habit.repeatable
        and HabitLog.objects.live().filter(habit=habit, local_date=day).exists()
    ):
        raise ApiError(
            409, ErrorCode.DAY_ALREADY_LOGGED, _("That day is already logged. Edit it instead.")
        )


def _open_run_of(user: Any) -> StopwatchRun | None:
    return StopwatchRun.objects.filter(user=user, status__in=OPEN_STOPWATCH).first()


def _already_running(run: StopwatchRun) -> ApiError:
    return ApiError(
        409,
        ErrorCode.STOPWATCH_ALREADY_RUNNING,
        _("Another stopwatch is open. Stop or discard it first."),
        extra={"existing_id": str(run.id)},
    )


def start_run(
    user: Any, data: dict[str, Any], updated_at: datetime | None = None
) -> tuple[StopwatchRun, bool]:
    """Idempotent by the client id: a replay returns the stored row (R13)."""
    existing = StopwatchRun.objects.filter(id=data["id"]).first()
    if existing is not None:
        if existing.user_id != user.id:
            raise not_found()
        return existing, False
    errors = Errors()
    now = timezone.now()
    if data["started_at"] > now + CLOCK_SKEW:
        errors.add("started_at", "in_future", _("The start cannot be in the future."))
    with transaction.atomic():
        lock_change_seq()  # before the row lock (ADR 0013, lock order)
        habit = habit_of(user, data["habit"], lock=True)
        day = data["local_date"]
        if day < habit.start_date or day > local_today(user):
            errors.add(
                "local_date", "out_of_range", _("Pick a day between the habit's start and today.")
            )
        errors.raise_if_any()
        _check_habit(habit, day)
        running = _open_run_of(user)
        if running is not None:
            raise _already_running(running)
        try:
            with transaction.atomic():
                run = StopwatchRun.objects.create(
                    id=data["id"],
                    user=user,
                    habit=habit,
                    local_date=day,
                    started_at=data["started_at"],
                    status=StopwatchStatus.RUNNING,
                    updated_at=updated_at or now,
                )
        except IntegrityError as exc:  # another device opened one meanwhile
            running = _open_run_of(user)
            if running is None:
                raise
            raise _already_running(running) from exc
    return run, True


def _check_pauses(run: StopwatchRun, until: datetime | None, paused_seconds: int) -> None:
    if until is None:
        return
    if until < run.started_at:
        raise ApiError(
            400,
            ErrorCode.VALIDATION_ERROR,
            _("One or more fields are invalid."),
            errors={
                "paused_at": [{"code": "before_start", "message": str(_("Before the start."))}]
            },
        )
    if paused_seconds > (until - run.started_at).total_seconds():
        raise ApiError(
            400,
            ErrorCode.VALIDATION_ERROR,
            _("One or more fields are invalid."),
            errors={
                "paused_seconds": [
                    {"code": "exceeds_elapsed", "message": str(_("Longer than the run."))}
                ]
            },
        )


def update_run(
    run: StopwatchRun, data: dict[str, Any], updated_at: datetime | None = None
) -> StopwatchRun:
    """Pause and resume: the device sends the state and its instants."""
    if run.status not in OPEN_STOPWATCH:
        raise _closed()
    status = data.get("status", run.status)
    paused_at = data.get("paused_at", run.paused_at)
    paused_seconds = data.get("paused_seconds", run.paused_seconds)
    if status == StopwatchStatus.PAUSED and paused_at is None:
        raise ApiError(
            400,
            ErrorCode.VALIDATION_ERROR,
            _("One or more fields are invalid."),
            errors={"paused_at": [{"code": "required", "message": str(_("Send when it paused."))}]},
        )
    if status == StopwatchStatus.RUNNING:
        paused_at = None
    _check_pauses(run, paused_at or (timezone.now() + CLOCK_SKEW), paused_seconds)
    run.status, run.paused_at, run.paused_seconds = status, paused_at, paused_seconds
    run.updated_at = updated_at or timezone.now()
    run.save()
    return run


def stop_run(
    run: StopwatchRun, data: dict[str, Any], updated_at: datetime | None = None
) -> StopwatchRun:
    """Close the run and create its log in one transaction (R28)."""
    if run.status not in OPEN_STOPWATCH:
        raise _closed()
    stopped_at, paused_seconds = data["stopped_at"], data["paused_seconds"]
    errors = Errors()
    if stopped_at <= run.started_at:
        errors.add("stopped_at", "before_start", _("The stop must come after the start."))
    errors.raise_if_any()
    _check_pauses(run, stopped_at, paused_seconds)
    habit = habit_of(run.user, run.habit_id)
    minutes = data["confirmed_minutes"]
    log_data: dict[str, Any] = {
        "id": data["log_id"],
        "habit": habit.id,
        "local_date": run.local_date,
        "source": LogSource.STOPWATCH,
        "moment": data.get("moment"),
        "note": data.get("note"),
        "client_created_at": stopped_at,
        "updated_at": updated_at,
    }
    if habit.unit == MeasureUnit.MINUTES:
        if data.get("value") is not None:
            errors.add("value", "not_allowed", _("The minutes are the value of this habit."))
        log_data["value"] = minutes
    else:
        if data.get("value") is None:
            errors.add("value", "required", _("Enter the habit's value."))
        log_data["value"] = data.get("value")
        log_data["extra_value"] = minutes
    errors.raise_if_any()
    with transaction.atomic():
        log, _created = create_log(run.user, log_data)
        run.status = StopwatchStatus.STOPPED
        run.stopped_at = stopped_at
        run.paused_at = None
        run.paused_seconds = paused_seconds
        run.measured_minutes = measured_minutes(
            (stopped_at - run.started_at).total_seconds() - paused_seconds
        )
        run.confirmed_minutes = minutes
        run.log = log
        run.updated_at = updated_at or timezone.now()
        run.save()
    return run


def discard_run(run: StopwatchRun, updated_at: datetime | None = None) -> StopwatchRun:
    """Close the run without a log. Free: `leave_run` is the user's own discard."""
    if run.status not in OPEN_STOPWATCH:
        raise _closed()
    run.status = StopwatchStatus.DISCARDED
    run.paused_at = None
    run.updated_at = updated_at or timezone.now()
    run.save()
    return run


def leave_run(run: StopwatchRun, left_at: datetime | None = None) -> StopwatchRun:
    """The user leaves an open run without saving: coins after the first minute
    (R18, R28). `left_at` is the device's instant of the discard, now when online."""
    from gamification.services.coins import charge_left

    run = discard_run(run, left_at)
    charge_left(run, run.updated_at)
    return run


def discard_open_runs(habit: Habit) -> None:
    """Archiving or deleting a habit throws its open run away (flow 09)."""
    for run in StopwatchRun.objects.filter(habit=habit, status__in=OPEN_STOPWATCH):
        discard_run(run)


def sync_run(
    user: Any, values: dict[str, Any], existing: StopwatchRun | None, updated_at: datetime
) -> StopwatchRun:
    """Full state pushed through `/sync/push`: start if new, then reach the pushed status."""
    if existing is None:
        existing, _created = start_run(user, values, updated_at)
    elif values["habit"] != existing.habit_id:
        raise ApiError(
            400,
            ErrorCode.VALIDATION_ERROR,
            _("One or more fields are invalid."),
            errors={"habit": [{"code": "immutable", "message": str(_("Cannot change."))}]},
        )
    status = values["status"]
    if status == existing.status and status not in OPEN_STOPWATCH:
        return existing
    if status == StopwatchStatus.STOPPED:
        missing = [n for n in ("stopped_at", "confirmed_minutes", "log_id") if not values.get(n)]
        if missing:
            raise ApiError(
                400,
                ErrorCode.VALIDATION_ERROR,
                _("One or more fields are invalid."),
                errors={
                    n: [{"code": "required", "message": str(_("This field is required."))}]
                    for n in missing
                },
            )
        return stop_run(existing, values, updated_at)
    if status == StopwatchStatus.DISCARDED:
        return leave_run(existing, updated_at)
    return update_run(existing, values, updated_at)


def run_of(user: Any, run_id: Any, lock: bool = False) -> StopwatchRun:
    qs = StopwatchRun.objects.select_related("user").filter(
        user=user, id=run_id, habit__deleted_at__isnull=True
    )
    if lock:
        qs = qs.select_for_update(of=("self",))
    run = qs.first()
    if run is None:
        raise not_found()
    return run


def current_run(user: Any) -> StopwatchRun | None:
    return (
        StopwatchRun.objects.filter(
            user=user, status__in=OPEN_STOPWATCH, habit__deleted_at__isnull=True
        )
        .select_related("user")
        .first()
    )
