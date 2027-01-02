"""Habit to calendar series links (R14)."""

from contextlib import AbstractContextManager
from datetime import datetime
from typing import Any

from django.db.models import OuterRef, Subquery
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.errors import ApiError, ErrorCode
from core.models import update_with_change_seq
from integrations.models import (
    CalendarConnection,
    CalendarEventInstance,
    CalendarEventSeries,
    CalendarStatus,
    EventStatus,
)
from integrations.signals import calendar_link_broken


def active_connection(user: Any) -> CalendarConnection | None:
    return CalendarConnection.objects.filter(user=user, status=CalendarStatus.ACTIVE).first()


def validate_calendar_link(user: Any, series_id: Any) -> None:
    """Registered in core.registry: called when a habit is linked."""
    if active_connection(user) is None:
        raise ApiError(422, ErrorCode.CALENDAR_CONNECTION_REQUIRED, _("Connect a calendar first."))
    exists = (
        series_id is not None
        and CalendarEventSeries.objects.filter(
            user=user, id=series_id, is_active=True, source__included=True
        ).exists()
    )
    if not exists:
        raise ApiError(422, ErrorCode.CALENDAR_SERIES_INVALID, _("Choose a calendar series."))


def changing_events(
    user: Any, series_ids: list[Any], now: datetime | None = None
) -> AbstractContextManager[None]:
    """Wraps every change of the events of these series, so the habits linked to them keep
    the days and results they already have (R14)."""
    from habits.services.calendar_days import events_change

    return events_change(user, series_ids, now)


def break_links(user: Any, series_ids: list[Any]) -> int:
    """R14: flag linked habits, keep everything else, notify."""
    from habits.models import Habit

    habits = list(
        Habit.objects.live().filter(
            user=user, calendar_series_id__in=series_ids, calendar_link_broken=False
        )
    )
    if not habits:
        return 0
    update_with_change_seq(
        Habit.objects.filter(id__in=[h.id for h in habits]),
        calendar_link_broken=True,
        updated_at=timezone.now(),
    )
    for habit in habits:
        calendar_link_broken.send(Habit, habit=habit)
    return len(habits)


def restore_links(user: Any, series_ids: list[Any]) -> int:
    from habits.models import Habit

    return update_with_change_seq(
        Habit.objects.live().filter(
            user=user, calendar_series_id__in=series_ids, calendar_link_broken=True
        ),
        calendar_link_broken=False,
        calendar_linked_at=timezone.now(),
        updated_at=timezone.now(),
    )


def linked_habit_ids(series_ids: list[Any]) -> dict[Any, list[Any]]:
    from habits.models import Habit

    out: dict[Any, list[Any]] = {}
    for habit_id, series_id in (
        Habit.objects.live()
        .filter(calendar_series_id__in=series_ids)
        .values_list("id", "calendar_series_id")
    ):
        out.setdefault(series_id, []).append(habit_id)
    return out


def active_holders(series_ids: list[Any]) -> dict[Any, Any]:
    """The active calendar habit holding each series (flow 12, decision 3)."""
    from core.enums import LinkType
    from habits.models import Habit, HabitStatus

    return dict(
        Habit.objects.live()
        .filter(
            calendar_series_id__in=series_ids,
            status=HabitStatus.ACTIVE,
            link_type=LinkType.CALENDAR,
        )
        .values_list("calendar_series_id", "id")
    )


def overlapping_holders(user: Any, series_ids: list[Any], exclude: Any = None) -> dict[Any, Any]:
    """The active habit whose blocks share time with each series (R14), from now on.

    All-day events are not blocks, and two blocks that only touch do not overlap."""
    from core.enums import LinkType
    from habits.models import Habit, HabitStatus

    holders = dict(
        Habit.objects.live()
        .filter(user=user, status=HabitStatus.ACTIVE, link_type=LinkType.CALENDAR)
        .exclude(calendar_series_id=None)
        .exclude(id=exclude)
        .values_list("calendar_series_id", "id")
    )
    if not holders:
        return {}
    blocks = CalendarEventInstance.objects.filter(
        user=user, is_all_day=False, end_at__gt=timezone.now(), series__source__included=True
    ).exclude(status=EventStatus.CANCELLED)
    other = (
        blocks.filter(
            series_id__in=list(holders),
            start_at__lt=OuterRef("end_at"),
            end_at__gt=OuterRef("start_at"),
        )
        .exclude(series_id=OuterRef("series_id"))
        .order_by("start_at", "id")
        .values("series_id")[:1]
    )
    pairs = (
        blocks.filter(series_id__in=series_ids)
        .annotate(other=Subquery(other))
        .exclude(other=None)
        .order_by("start_at", "id")
        .values_list("series_id", "other")
    )
    found: dict[Any, Any] = {}
    for series_id, other_id in pairs:
        found.setdefault(series_id, holders[other_id])
    return found


def overlapping_habit(user: Any, series_id: Any, exclude: Any = None) -> Any:
    """Registered in core.registry: the habit in the way when another one is linked."""
    return overlapping_holders(user, [series_id], exclude).get(series_id)
