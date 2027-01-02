"""Closing the days of calendar habits, and moving the ones with a frequency to them (R14)."""

from collections.abc import Collection, Iterable, Iterator
from contextlib import contextmanager
from datetime import date, datetime, timedelta
from typing import Any

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from core import registry
from core.enums import LinkType
from core.models import lock_change_seq
from core.registry import CalendarBlock
from core.time import daterange, local_today
from habits.models import (
    Habit,
    HabitCalendarDay,
    HabitConfigVersion,
    HabitLostBlock,
    HabitStatus,
)
from habits.selectors.calendar_days import due_days, event_days, late_days, paid_days
from habits.services.rules import follow_calendar


def close_calendar_days(habit: Habit, versions: list[HabitConfigVersion], today: date) -> None:
    """Store whether each day before `today` was due, with the events known now, and hold
    today once it pays. A closed day is written again only for a session that had started
    when its event went. Needs a transaction."""
    since = next((v.effective_from for v in versions if v.follows_calendar), None)
    if since is None:
        return
    start = max(since, habit.start_date)
    _close_past(habit, start, today)
    _count_late(habit, start, today)
    if start <= today:
        _hold_today(habit, today)


def _close_past(habit: Habit, start: date, today: date) -> None:
    end = today - timedelta(days=1)
    days = HabitCalendarDay.objects.filter(habit=habit)
    last = days.filter(closed=True).order_by("-date").values_list("date", flat=True).first()
    if last is not None:
        start = max(start, last + timedelta(days=1))
    if start > end:
        return
    # Before the new rows take a lock on the habit, which the evaluation locks too (ADR 0013).
    lock_change_seq()
    held = days.filter(closed=False, date__lte=end)
    due = due_days(habit, start, end)
    for day in held.values_list("date", flat=True):
        held.filter(date=day).update(due=day in due, closed=True, updated_at=timezone.now())
    HabitCalendarDay.objects.bulk_create(
        [
            HabitCalendarDay(user_id=habit.user_id, habit=habit, date=day, due=day in due)
            for day in daterange(start, end)
        ],
        ignore_conflicts=True,
    )


def _count_late(habit: Habit, start: date, today: date) -> None:
    """R14: the only change to a closed day, from not due to due."""
    late = late_days(habit, start, today - timedelta(days=1))
    days = HabitCalendarDay.objects.filter(habit=habit, closed=True, due=False, date__in=late)
    if late and days.exists():
        lock_change_seq()
        days.update(due=True, updated_at=timezone.now())


def _hold_today(habit: Habit, today: date) -> None:
    """R14: today keeps its result once it pays, even if its event then moves or goes."""
    held = HabitCalendarDay.objects.filter(habit=habit, date=today, closed=False)
    if not paid_days(habit, [today]):
        held.delete()
        return
    if held.exists():
        return
    if not event_days(habit, today, today) and not late_days(habit, today, today):
        return
    lock_change_seq()
    HabitCalendarDay.objects.get_or_create(
        habit=habit,
        date=today,
        defaults={"user_id": habit.user_id, "due": True, "closed": False},
    )


def keep_lost_blocks(
    habits: Iterable[Habit], blocks: Collection[CalendarBlock], now: datetime
) -> None:
    """Remember the blocks that go, for the sessions started on them and not closed or sent yet. Needs a
    transaction."""
    rows = [
        HabitLostBlock(
            user_id=habit.user_id,
            habit=habit,
            start_at=block.start_at,
            end_at=block.end_at,
            lost_at=now,
        )
        for habit in habits
        for block in blocks
        if block.series == habit.calendar_series_id
        and (habit.calendar_linked_at is None or block.end_at > habit.calendar_linked_at)
    ]
    if rows:
        lock_change_seq()
        HabitLostBlock.objects.bulk_create(
            rows,
            update_conflicts=True,
            unique_fields=["habit", "start_at", "end_at"],
            update_fields=["lost_at", "updated_at"],
        )


def purge_lost_blocks() -> int:
    """Cleaner: past the window of the calendar cache no session is accepted anyway."""
    limit = timezone.now() - timedelta(days=settings.CALENDAR_WINDOW_PAST_DAYS)
    return HabitLostBlock.objects.filter(end_at__lt=limit).delete()[0]


@contextmanager
def events_change(
    user: Any, series_ids: Collection[Any], now: datetime | None = None
) -> Iterator[None]:
    """Wraps every change or removal of events of these series. The days already over keep
    what the app knew about them, today its result if it already pays, and the blocks that
    go are remembered for the sessions that end or arrive later."""
    now = now or timezone.now()
    today = local_today(user, now)
    with transaction.atomic():
        habits = list(
            Habit.objects.live()
            .filter(user=user, link_type=LinkType.CALENDAR, calendar_series_id__in=series_ids)
            .select_related("user")
            .prefetch_related("config_versions")
        )
        for habit in habits:
            close_calendar_days(habit, list(habit.config_versions.all()), today)
        before = registry.started_calendar_blocks(user, series_ids, now)
        yield
        gone = before - registry.started_calendar_blocks(user, series_ids, now)
        keep_lost_blocks(habits, gone, now)


@transaction.atomic
def adopt_calendar_days(user: Any, today: date) -> int:
    """Move the calendar habits that still have a frequency to the days of their series, from
    their next period (R6). What they already closed keeps its rules. Safe to repeat."""
    from habits.services.habits import _effective_from, _streak_rows

    waiting = [
        habit
        for habit in Habit.objects.live()
        .filter(
            user=user,
            link_type=LinkType.CALENDAR,
            status=HabitStatus.ACTIVE,
            follows_calendar=False,
        )
        .select_related("user")
        .prefetch_related("config_versions")
        if (versions := list(habit.config_versions.all())) and not versions[-1].follows_calendar
    ]
    if waiting:
        lock_change_seq()
    for habit in waiting:
        latest = list(habit.config_versions.all())[-1]
        rules = follow_calendar(latest.rule_values())
        if latest.effective_from <= today and habit.start_date < today:
            HabitConfigVersion.objects.get_or_create(
                habit=habit,
                effective_from=_effective_from(habit, rules, today, today),
                defaults={"user": user, **rules},
            )
        else:  # a change already waiting, or a habit still being set up, takes the new rule
            for name, value in rules.items():
                setattr(latest, name, value)
            latest.save()
            if habit.start_date >= today:
                for name, value in rules.items():
                    setattr(habit, name, value)
        habit.save()  # every device pulls the scheduled change
        _streak_rows(habit)
    return len(waiting)
