"""The days a calendar habit is due: the ones its series has an event on (R14)."""

from collections.abc import Collection
from datetime import date, datetime, timedelta

from core import registry
from core.time import local_date_of
from habits.models import Habit, HabitCalendarDay, HabitLostBlock


def event_days(habit: Habit, start: date, end: date) -> set[date]:
    """The days of the events the app knows now; none while the habit has no live series."""
    if start > end or habit.calendar_series_id is None or habit.calendar_link_broken:
        return set()
    return registry.calendar_event_days(
        habit.user, habit.calendar_series_id, start, end, habit.calendar_linked_at
    )


def paid_days(
    habit: Habit, days: Collection[date], started_before: datetime | None = None
) -> set[date]:
    """Those of `days` whose minutes reach the minimum of their day, the least that pays; with
    `started_before`, only the minutes of the sessions that had started then."""
    provider = registry.session_value_provider()
    if not days or provider is None:
        return set()
    minutes = provider(habit, min(days), max(days), started_before)
    versions = list(habit.config_versions.all())

    def minimum(day: date) -> int:
        return [v for v in versions if v.effective_from <= day][-1].minimum

    return {day for day in days if minutes.get(day, 0) >= minimum(day)}


def late_days(habit: Habit, start: date, end: date) -> set[date]:
    """The days whose event went, but not before a session that pays had started (R14)."""
    lost: dict[date, datetime] = {}
    for start_at, lost_at in habit.lost_blocks.values_list("start_at", "lost_at"):
        day = local_date_of(habit.user, start_at)
        if start <= day <= end:
            lost[day] = max(lost_at, lost.get(day, lost_at))
    return {day for day in paid_days(habit, lost) if paid_days(habit, [day], lost[day])}


def lost_block(habit: Habit, started: datetime, lead: timedelta) -> HabitLostBlock | None:
    """The block a session started on, when the server learned only later that it was gone."""
    return (
        habit.lost_blocks.filter(
            start_at__lte=started + lead, end_at__gt=started, lost_at__gt=started
        )
        .order_by("start_at")
        .first()
    )


def due_days(habit: Habit, start: date, end: date) -> frozenset[date]:
    """Closed days as they were stored, the others from the events of the series. A day held
    because it paid stays due without its event while it still pays, and so does one
    whose session had started when its event went."""
    closed: dict[date, bool] = {}
    held: list[date] = []
    rows = HabitCalendarDay.objects.filter(habit=habit, date__range=(start, end))
    for day, due, is_closed in rows.values_list("date", "due", "closed"):
        if is_closed:
            closed[day] = due
        else:
            held.append(day)
    open_from = max(closed) + timedelta(days=1) if closed else start
    return frozenset(
        {day for day, due in closed.items() if due}
        | event_days(habit, open_from, end)
        | paid_days(habit, held)
        | late_days(habit, open_from, end)
    )
