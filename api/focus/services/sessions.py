"""Focus sessions (R15, R16, R17; flow 16)."""

from collections.abc import Iterable
from datetime import date, datetime, timedelta
from typing import Any

from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.enums import MeasureUnit
from core.errors import ApiError, field_error
from core.time import local_date_of, local_midnight
from focus.models import FocusPreset, FocusSession, FocusSource, FocusStatus
from focus.services.presets import find_preset
from focus.signals import session_changed
from habits.models import Habit, HabitLostBlock
from habits.selectors.calendar_days import lost_block
from integrations.models import CalendarEventInstance
from integrations.selectors.calendar import (
    START_LEAD,
    block_in_the_way,
    next_block,
    startable_block,
)
from integrations.services.links import active_connection
from tracking.services.evaluation import evaluate_habit
from tracking.services.logs import clamp_updated_at, ensure_open, habit_of, not_found

MAX_DURATION = timedelta(hours=24)
Block = CalendarEventInstance | HabitLostBlock


def check_preconditions(user: Any, habit: Habit) -> None:
    """R15, in the order the client explains them."""
    if habit.link_type != "calendar":
        raise ApiError(
            422, "focus_habit_not_linked", _("Sessions need a habit linked to the calendar.")
        )
    if habit.unit != MeasureUnit.MINUTES:
        raise ApiError(422, "focus_unit_not_time", _("Sessions need a habit measured in minutes."))
    if active_connection(user) is None:
        raise ApiError(422, "focus_calendar_not_connected", _("Connect a calendar first."))
    if habit.calendar_link_broken:
        raise ApiError(
            422, "focus_calendar_link_broken", _("Relink this habit to a calendar series first.")
        )
    ensure_open(habit)


def _counted_seconds(started: datetime, ended: datetime, blocks: Iterable[Block | None]) -> int:
    """The most a session can count: until it ended or its block did (decision 3)."""
    ends = [block.end_at for block in blocks if block is not None]
    limit = min(ended, max(ends)) if ends else ended
    return max(int((limit - started).total_seconds()), 0)


def _check_times(
    started: datetime,
    ended: datetime | None,
    focused: int,
    blocks: Iterable[Block | None] = (),
) -> None:
    """R16; counting also stops at the end of the session's block (decision 3)."""
    if ended is None:
        return
    if ended < started:
        raise field_error("ended_at", "before_start", _("Must be after the start."))
    if ended - started > MAX_DURATION:
        raise field_error("ended_at", "too_long", _("A session lasts at most 24 hours."))
    if focused > _counted_seconds(started, ended, blocks):
        raise ApiError(
            422,
            "focus_seconds_exceed_duration",
            _("Focused time cannot exceed the session's duration."),
            errors={
                "focused_seconds": [{"code": "exceeds_duration", "message": str(_("Too long."))}]
            },
        )


def _instance_of(user: Any, habit: Habit, instance_id: Any) -> CalendarEventInstance | None:
    if instance_id is None:
        return None
    instance = CalendarEventInstance.objects.filter(
        id=instance_id, user=user, series_id=habit.calendar_series_id
    ).first()
    if instance is None:
        raise field_error("event_instance", "invalid", _("Not a block of this habit's series."))
    return instance


def _free(user: Any, block: CalendarEventInstance) -> CalendarEventInstance:
    """R15: of two blocks that share time, only the first one takes a session."""
    other = block_in_the_way(user, block)
    if other is None:
        return block
    raise ApiError(
        422,
        "focus_block_overlaps",
        _("This block shares its time with another habit's block. Move one in your calendar."),
        extra={"overlaps_with": other.title or other.series.title},
    )


def _block(user: Any, habit: Habit, started: datetime, instance_id: Any) -> CalendarEventInstance:
    """The block a new session belongs to: in progress at its start or starting
    within 5 minutes (decision 2); the one the client names must be such a block."""
    if instance_id is not None:
        instance = _instance_of(user, habit, instance_id)
        if instance is not None and instance.start_at - START_LEAD <= started < instance.end_at:
            return _free(user, instance)
    else:
        found = startable_block(user, habit.calendar_series_id, started)
        if found is not None:
            return _free(user, found)
    upcoming = next_block(user, habit.calendar_series_id, started)
    raise ApiError(
        422,
        "focus_no_block",
        _("Sessions start from 5 minutes before a block of this habit until it ends."),
        extra={"next_block_start": upcoming.start_at.isoformat() if upcoming else None},
    )


def _start(
    user: Any, habit: Habit, data: dict[str, Any], kept: HabitLostBlock | None
) -> CalendarEventInstance | None:
    """The block of a new session. One that started before the server knew its block was
    gone (`kept`) is taken whatever the calendar says now (R14)."""
    if kept is None:
        check_preconditions(user, habit)
        return _block(user, habit, data["started_at"], data.get("event_instance"))
    ensure_open(habit)
    instance = startable_block(user, habit.calendar_series_id, data["started_at"])
    return _free(user, instance) if instance is not None else None


def _refuse_manual(data: dict[str, Any]) -> None:
    if data.get("source") == FocusSource.MANUAL:
        raise field_error(
            "source", "manual_removed", _("Sessions are timed; manual sessions no longer exist.")
        )


def _config(user: Any, data: dict[str, Any]) -> tuple[FocusPreset | None, dict]:
    preset = None
    if data.get("preset"):
        preset = find_preset(user, data["preset"], field="preset")
    config = data.get("config") or (preset.config() if preset else None)
    if config is None:
        raise field_error("config", "required", _("Send a preset or a configuration."))
    return preset, config


def create_session(
    user: Any, data: dict[str, Any]
) -> tuple[FocusSession, bool, CalendarEventInstance | None]:
    existing = FocusSession.objects.filter(id=data["id"]).first()
    if existing is not None:
        if existing.user_id != user.id:
            raise not_found()
        return existing, False, None
    _refuse_manual(data)
    habit = habit_of(user, data["habit"])
    instance = _start(user, habit, data, lost_block(habit, data["started_at"], START_LEAD))
    preset, config = _config(user, data)
    updated_at, _skew = clamp_updated_at(data.get("updated_at"))
    try:
        with transaction.atomic():
            session = FocusSession.objects.create(
                id=data["id"],
                user=user,
                habit=habit,
                event_instance=instance,
                preset=preset,
                config=config,
                started_at=data["started_at"],
                ended_at=None,
                focused_seconds=0,
                cycles_completed=data.get("cycles_completed") or 0,
                status=FocusStatus.IN_PROGRESS,
                source=FocusSource.TIMER,
                note=data.get("note"),
                updated_at=updated_at,
            )
    except IntegrityError as exc:
        # A concurrent retry of the same id lost the race: answer it as a replay.
        replay = FocusSession.objects.filter(id=data["id"], user=user).first()
        if replay is not None:
            return replay, False, None
        raise ApiError(
            409, "focus_session_running", _("Finish your running session first.")
        ) from exc
    return session, True, None


def _ended() -> ApiError:
    return field_error("status", "closed", _("The session has ended."))


def _check_end(started: datetime, ended: datetime | None) -> datetime:
    """When a session was left. No 24 hour limit: it keeps no time."""
    if ended is None:
        raise field_error("ended_at", "required", _("Send when the session ended."))
    if ended < started:
        raise field_error("ended_at", "before_start", _("Must be after the start."))
    return ended


def leave_session(
    session: FocusSession, ended_at: datetime | None, updated_at: datetime | None = None
) -> FocusSession:
    """The user leaves a running session without saving: no time, and coins after
    the first minute (R16, R18). Its plan stays, so the items it ticked stay done.
    Nothing was counted while it ran, so nothing is evaluated again."""
    from gamification.services.coins import charge_left

    if session.status == FocusStatus.ABANDONED:
        return session
    if session.status != FocusStatus.IN_PROGRESS or session.is_deleted:
        raise _ended()
    ended = _check_end(session.started_at, ended_at)
    session.status = FocusStatus.ABANDONED
    session.ended_at = ended
    session.focused_seconds = 0
    session.cycles_completed = 0
    session.updated_at = updated_at or timezone.now()
    session.save()
    charge_left(session, ended)
    return session


def update_session(session: FocusSession, data: dict[str, Any]) -> FocusSession:
    habit = habit_of(session.user, session.habit_id)
    if data.get("status") == FocusStatus.ABANDONED:
        return leave_session(session, data.get("ended_at"))
    if session.status == FocusStatus.ABANDONED:
        raise _ended()
    if "status" in data:
        session.status = data["status"]
        if session.ended_at is None and "ended_at" not in data:
            raise field_error("ended_at", "required", _("Send when the session ended."))
    for field in ("ended_at", "focused_seconds", "cycles_completed", "note"):
        if field in data:
            setattr(session, field, data[field])
    kept = lost_block(habit, session.started_at, START_LEAD)
    if kept is not None:
        session.event_instance = startable_block(
            session.user, habit.calendar_series_id, session.started_at
        )
    elif "event_instance" in data:
        session.event_instance = _instance_of(session.user, habit, data["event_instance"])
    if session.ended_at is not None and session.status == FocusStatus.IN_PROGRESS:
        raise field_error("status", "required", _("Close the session as completed or interrupted."))
    _check_times(
        session.started_at,
        session.ended_at,
        session.focused_seconds,
        (session.event_instance, kept),
    )
    session.updated_at = timezone.now()
    session.save()
    evaluate_habit(habit)
    session_changed.send(FocusSession, session=session)
    return session


def delete_session(session: FocusSession, updated_at: datetime | None = None) -> None:
    """Tombstone. Deleting a running session is leaving it (R18); a closed one is free."""
    from focus.services.plans import drop_plan
    from gamification.services.coins import charge_left

    running = session.status == FocusStatus.IN_PROGRESS and not session.is_deleted
    session.is_deleted = True
    session.updated_at = updated_at or timezone.now()
    session.save(update_fields=["is_deleted", "updated_at"])
    drop_plan(session)
    if running:
        charge_left(session, session.updated_at)
    habit = Habit.objects.filter(id=session.habit_id, deleted_at__isnull=True).first()
    if habit is not None:
        evaluate_habit(habit)
    session_changed.send(FocusSession, session=session)


def sync_session(
    user: Any, data: dict[str, Any], existing: FocusSession | None, updated_at: datetime
) -> FocusSession:
    """R13: store the full session state pushed by a device (create or replace)."""
    from gamification.services.coins import charge_left

    habit = habit_of(user, data["habit"])
    status = data["status"]
    ended = data.get("ended_at")
    left = status == FocusStatus.ABANDONED
    focused = 0 if left else data.get("focused_seconds") or 0
    if status == FocusStatus.IN_PROGRESS and ended is not None:
        raise field_error("status", "required", _("Close the session as completed or interrupted."))
    if status != FocusStatus.IN_PROGRESS and ended is None:
        raise field_error("ended_at", "required", _("Send when the session ended."))
    kept = lost_block(habit, data["started_at"], START_LEAD)
    instance: CalendarEventInstance | None
    if existing is None:
        _refuse_manual(data)
        instance = _start(user, habit, data, kept)
    elif existing.habit_id != habit.id:
        raise field_error("habit", "immutable", _("A session cannot move to another habit."))
    elif kept is not None:
        instance = startable_block(user, habit.calendar_series_id, data["started_at"])
    elif data.get("event_instance") is not None:
        instance = _instance_of(user, habit, data["event_instance"])
    else:
        instance = existing.event_instance
    if existing is not None and (left or existing.status == FocusStatus.ABANDONED):
        if not left:
            raise _ended()
        return leave_session(existing, ended, updated_at)
    if left:
        _check_end(data["started_at"], ended)
    else:
        _check_times(data["started_at"], ended, focused)
    if ended is not None:
        # The device may not know the block's end (it started offline, or the event moved):
        # the time past it does not count, and the rest is kept instead of refused.
        focused = min(focused, _counted_seconds(data["started_at"], ended, (instance, kept)))
    preset, config = _config(user, data)
    session = existing or FocusSession(id=data["id"], user=user, habit=habit)
    session.event_instance = instance
    session.preset = preset
    session.config = config
    session.started_at = data["started_at"]
    session.ended_at = ended
    session.focused_seconds = focused
    session.cycles_completed = 0 if left else data.get("cycles_completed") or 0
    session.status = status
    if existing is None:
        session.source = FocusSource.TIMER
    session.note = data.get("note")
    session.is_deleted = False
    session.updated_at = updated_at
    try:
        with transaction.atomic():
            session.save()
    except IntegrityError as exc:
        raise ApiError(
            409, "focus_session_running", _("Finish your running session first.")
        ) from exc
    if left and ended is not None:  # started and left offline
        charge_left(session, ended)
        return session
    evaluate_habit(habit)
    session_changed.send(FocusSession, session=session)
    return session


def split_by_local_date(user: Any, start: datetime, end: datetime, seconds: int) -> dict[date, int]:
    """R16: focused seconds per local date, in proportion to the wall-clock overlap."""
    if seconds <= 0 or end <= start:
        return {}
    total = (end - start).total_seconds()
    out: dict[date, int] = {}
    day = local_date_of(user, start)
    assigned = 0
    while True:
        day_start = max(start, local_midnight(user, day))
        day_end = min(end, local_midnight(user, day + timedelta(days=1)))
        if day_end > day_start:
            share = int(seconds * (day_end - day_start).total_seconds() / total)
            out[day] = share
            assigned += share
        if day_end >= end:
            break
        day += timedelta(days=1)
    last = max(out)
    out[last] += seconds - assigned
    return out


def minutes_by_day(
    user: Any, sessions: Iterable[FocusSession], start: date, end: date
) -> dict[date, int]:
    """Focused minutes of the sessions in each local day of the range (R16)."""
    seconds: dict[date, int] = {}
    for session in sessions:
        if session.ended_at is None:
            continue
        for day, value in split_by_local_date(
            user, session.started_at, session.ended_at, session.focused_seconds
        ).items():
            if start <= day <= end:
                seconds[day] = seconds.get(day, 0) + value
    return {day: value // 60 for day, value in seconds.items()}


def sessions_between(user: Any, habits: list[Habit], start: date, end: date) -> list[FocusSession]:
    """Ended sessions that count, with some time in the local days `start` to `end`."""
    return list(
        FocusSession.objects.counted().filter(
            habit__in=habits,
            ended_at__isnull=False,
            started_at__lt=local_midnight(user, end + timedelta(days=1)),
            ended_at__gt=local_midnight(user, start),
        )
    )


def session_values(
    habit: Habit, start: date, end: date, started_before: datetime | None = None
) -> dict[date, int]:
    """Registered value provider: the habit's daily time from its sessions, or only from those
    that started before `started_before`."""
    user = habit.user
    sessions = sessions_between(user, [habit], start, end)
    if started_before is not None:
        sessions = [s for s in sessions if s.started_at < started_before]
    return minutes_by_day(user, sessions, start, end)


def export_sessions(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(s.id),
            "habit": str(s.habit_id),
            "started_at": s.started_at,
            "ended_at": s.ended_at,
            "focused_seconds": s.focused_seconds,
            "status": s.status,
            "source": s.source,
            "note": s.note or "",
        }
        for s in FocusSession.objects.live().filter(user=user).order_by("started_at")
    ]
