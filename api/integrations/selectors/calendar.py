from collections.abc import Collection
from datetime import date, datetime, timedelta
from typing import Any

from django.db.models import Q, QuerySet
from django.utils import timezone

from core.registry import CalendarBlock
from core.time import local_date_of, local_midnight, local_today
from integrations.models import (
    CalendarConnection,
    CalendarEventInstance,
    CalendarEventSeries,
    EventStatus,
)


def integration_status(user: Any) -> dict[str, Any]:
    connection = CalendarConnection.objects.filter(user=user).first()
    if connection is None:
        return {"connected": False, "connection": None}
    return {
        "connected": connection.status == "active",
        "connection": {
            "id": connection.id,
            "provider": connection.provider,
            "account_email": connection.account_email,
            "status": connection.status,
            "scopes": connection.scopes,
            "last_synced_at": connection.last_synced_at,
            "last_error": connection.last_error or None,
            "included_sources": connection.sources.filter(included=True).count(),
            "created_at": connection.created_at,
            "updated_at": connection.updated_at,
        },
    }


def series_for(
    user: Any, search: str | None = None, source: Any = None
) -> QuerySet[CalendarEventSeries]:
    qs = CalendarEventSeries.objects.filter(
        user=user, is_active=True, source__included=True
    ).select_related("source")
    if search:
        qs = qs.filter(title__icontains=search)
    if source:
        qs = qs.filter(source_id=source)
    return qs.order_by("title", "id")


def instances_between(
    user: Any, start: datetime, end: datetime, series: Any = None
) -> QuerySet[CalendarEventInstance]:
    qs = (
        CalendarEventInstance.objects.filter(
            user=user, start_at__lt=end, end_at__gt=start, series__source__included=True
        )
        .exclude(status=EventStatus.CANCELLED)
        .select_related("series")
    )
    if series:
        qs = qs.filter(series_id=series)
    return qs.order_by("start_at", "id")


START_LEAD = timedelta(minutes=5)


def _blocks(user: Any, series_id: Any) -> Any:
    return CalendarEventInstance.objects.filter(
        user=user,
        series_id=series_id,
        is_all_day=False,
        series__source__included=True,
    ).exclude(status=EventStatus.CANCELLED)


def event_days(
    user: Any, series_id: Any, start: date, end: date, since: datetime | None = None
) -> set[date]:
    """Registered in core.registry: the local days from `start` to `end` on which a block of the
    series starts (R14). Several blocks make one day; one past midnight is of its first day."""
    blocks = _blocks(user, series_id).filter(
        start_at__gte=local_midnight(user, start),
        start_at__lt=local_midnight(user, end + timedelta(days=1)),
    )
    if since is not None:
        blocks = blocks.filter(end_at__gt=since)
    return {local_date_of(user, at) for at in blocks.values_list("start_at", flat=True)}


def started_blocks(user: Any, series_ids: Collection[Any], now: datetime) -> set[CalendarBlock]:
    """Registered in core.registry: the blocks a session may already have been done on (R14)."""
    rows = (
        CalendarEventInstance.objects.filter(
            user=user,
            series_id__in=series_ids,
            is_all_day=False,
            series__source__included=True,
            start_at__lte=now + START_LEAD,
        )
        .exclude(status=EventStatus.CANCELLED)
        .values_list("series_id", "start_at", "end_at")
    )
    return {CalendarBlock(*row) for row in rows}


def upcoming_days(user: Any, series_ids: list[Any]) -> dict[Any, list[date]]:
    """The known days of each series from today on, in order: a habit would be due on them."""
    now = timezone.now()
    blocks = CalendarEventInstance.objects.filter(
        user=user,
        series_id__in=series_ids,
        is_all_day=False,
        start_at__gte=local_midnight(user, local_today(user, now)),
        end_at__gt=now,
    ).exclude(status=EventStatus.CANCELLED)
    found: dict[Any, set[date]] = {}
    for series_id, at in blocks.values_list("series_id", "start_at"):
        found.setdefault(series_id, set()).add(local_date_of(user, at))
    return {series_id: sorted(days) for series_id, days in found.items()}


def startable_block(user: Any, series_id: Any, at: datetime) -> CalendarEventInstance | None:
    """Flow 16, decision 2: the block in progress at `at`, or starting within 5 minutes."""
    if series_id is None:
        return None
    return (
        _blocks(user, series_id)
        .filter(start_at__lte=at + START_LEAD, end_at__gt=at)
        .order_by("start_at")
        .first()
    )


def block_in_the_way(user: Any, block: CalendarEventInstance) -> CalendarEventInstance | None:
    """R15: the earlier block of another active habit that shares time with this one.

    Linking refuses clashes (R14), but an event can move in the calendar afterwards. The block
    that starts first keeps its session; the id decides between two that start together."""
    from core.enums import LinkType
    from habits.models import Habit, HabitStatus

    series = (
        Habit.objects.live()
        .filter(
            user=user,
            status=HabitStatus.ACTIVE,
            link_type=LinkType.CALENDAR,
            calendar_link_broken=False,
        )
        .exclude(calendar_series_id=None)
        .exclude(calendar_series_id=block.series_id)
        .values("calendar_series_id")
    )
    return (
        CalendarEventInstance.objects.filter(
            Q(start_at__lt=block.start_at) | Q(start_at=block.start_at, id__lt=block.id),
            user=user,
            series_id__in=series,
            is_all_day=False,
            series__source__included=True,
            end_at__gt=block.start_at,
        )
        .exclude(status=EventStatus.CANCELLED)
        .select_related("series")
        .order_by("start_at", "id")
        .first()
    )


def next_block(user: Any, series_id: Any, at: datetime) -> CalendarEventInstance | None:
    if series_id is None:
        return None
    return _blocks(user, series_id).filter(start_at__gt=at).order_by("start_at").first()


def events_this_week(source: Any, now: datetime | None = None) -> int:
    """Cached, non-cancelled instances of the source's active series that overlap
    the user's current week (R12, user timezone); 0 when the source is not included."""
    if not source.included:
        return 0
    user = source.user
    first, last = user.weeks.bounds(local_today(user, now or timezone.now()))
    begin = local_midnight(user, first)
    end = local_midnight(user, last + timedelta(days=1))
    return (
        CalendarEventInstance.objects.filter(
            user=user,
            series__source=source,
            series__is_active=True,
            start_at__lt=end,
            end_at__gt=begin,
        )
        .exclude(status=EventStatus.CANCELLED)
        .count()
    )
