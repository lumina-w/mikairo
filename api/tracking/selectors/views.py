"""Read models of the Today, Week and Calendar views (flows 08 and 10, R10, R12)."""

from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from functools import cached_property
from typing import Any

from django.conf import settings
from django.utils import timezone

from core.enums import HabitKind
from core.periods import MONTHLY, WEEKLY, period_bounds, week_number
from core.time import daterange, local_midnight, local_today
from habits.models import Habit, HabitArchivedRange, HabitStatus
from habits.schedule import MONTH, WEEK, is_counted, primary_horizon
from tracking import scoring
from tracking.models import HabitLog, PeriodResult
from tracking.services.evaluation import (
    Outcome,
    Plan,
    SlotItem,
    asks_times_in,
    plan_for,
    times_result,
)

MET_STATES = (scoring.MINIMUM, scoring.PARTIAL, scoring.TARGET)
DUE_STATUSES = (scoring.FAILED, *MET_STATES, "protected", "pending")


def week_info(start: date, end: date) -> dict[str, Any]:
    return {"number": week_number(start, end), "start": start, "end": end}


def summary_of(habit: Habit) -> dict[str, Any]:
    subcategory = habit.subcategory
    return {
        "id": habit.id,
        "title": habit.title,
        "kind": habit.kind,
        "subcategory": habit.subcategory_id,
        "category": subcategory.category.key,
        "area": subcategory.category.area.key,
        "label": habit.label_id,
        "unit": habit.unit,
        "frequency": habit.frequency,
        "link_type": habit.link_type,
        "status": habit.status,
        "calendar_link_broken": habit.calendar_link_broken,
    }


def today_summary_of(habit: Habit) -> dict[str, Any]:
    """`summary_of` plus the fields the log sheet needs (flow 08)."""
    return {
        **summary_of(habit),
        "currency": habit.currency,
        "extra_unit": habit.extra_unit,
        "repeatable": habit.repeatable,
        "serving": habit.serving,
        "moments": habit.moments,
        "start_date": habit.start_date,
        "times_per_period": habit.times_per_period,
        "follows_calendar": habit.follows_calendar,
    }


def live_habits(user: Any, started_by: date, active_only: bool = False) -> list[Habit]:
    qs = Habit.objects.live().filter(user=user, start_date__lte=started_by)
    if active_only:
        qs = qs.filter(status=HabitStatus.ACTIVE)
    return list(
        qs.select_related("subcategory__category__area", "user").order_by(
            "sort_order", "created_at"
        )
    )


@dataclass
class HabitDays:
    """Everything the views need about one habit over a date range."""

    habit: Habit
    plan: Plan
    logs: dict[date, list[HabitLog]] = field(default_factory=dict)
    results: list[PeriodResult] = field(default_factory=list)

    @property
    def values(self) -> dict[date, int]:
        return self.plan.values

    @cached_property
    def _day_items(self) -> dict[date, SlotItem]:
        # Reversed, so the first item of a day wins.
        return {i.slot.start: i for i in reversed(self.plan.items) if i.is_day}

    @cached_property
    def counted_items(self) -> list[SlotItem]:
        """The periods of an "X times" or quarterly form."""
        return [i for i in self.plan.items if not i.is_day]

    @cached_property
    def judged_items(self) -> list[SlotItem]:
        """`counted_items` without the periods that touch archived days, never judged (R3)."""
        return [
            i
            for i in self.counted_items
            if not self.plan.touches_archive(
                *self.plan.bounds(primary_horizon(i.version.frequency), i.slot.end)
            )
        ]

    def counts_on(self, day: date) -> bool:
        """Whether a log of `day` would count in one of the counted periods."""
        return any(
            i.slot.start <= day <= i.slot.end and day.isoweekday() in i.schedule.days
            for i in self.counted_items
        )

    def day_item(self, day: date) -> SlotItem | None:
        return self._day_items.get(day)

    def protected_on(self, day: date) -> bool:
        return any(
            r.is_primary and r.protected_by_freeze and r.period_start <= day <= r.period_end
            for r in self.results
        )


def load(habits: list[Habit], start: date, end: date) -> dict[Any, HabitDays]:
    """Batch the logs and primary results of the range; plans per habit."""
    logs: dict[Any, dict[date, list[HabitLog]]] = defaultdict(lambda: defaultdict(list))
    for entry in (
        HabitLog.objects.live()
        .filter(habit__in=habits, local_date__range=(start, end))
        .order_by("local_date", "created_at")
    ):
        logs[entry.habit_id][entry.local_date].append(entry)
    ranges: dict[Any, list[tuple[date, date | None]]] = defaultdict(list)
    # Every range: the plan also scores periods (a quarter) that start before the view.
    for row in HabitArchivedRange.objects.filter(habit__in=habits, starts_on__lte=end):
        ranges[row.habit_id].append((row.starts_on, row.ends_on))
    results: dict[Any, list[PeriodResult]] = defaultdict(list)
    for result in PeriodResult.objects.filter(
        habit__in=habits, is_primary=True, period_end__gte=start, period_start__lte=end
    ).order_by("period_start"):
        results[result.habit_id].append(result)
    return {
        habit.id: HabitDays(
            habit=habit,
            plan=plan_for(habit, end, ranges=ranges[habit.id]),
            logs=logs[habit.id],
            results=results[habit.id],
        )
        for habit in habits
    }


def day_status(data: HabitDays, day: date, today: date) -> str:
    """Status of one day cell (DayStatus)."""
    habit = data.habit
    if day < habit.start_date or data.plan.archived(day):
        return "not_due"  # archived days are frozen like days off
    version = data.plan.version_on(day)
    if is_counted(version.frequency, version.monthly_mode):
        if data.logs.get(day) or data.values.get(day, 0) > 0:
            return "logged"
        return "empty" if data.counts_on(day) else "not_due"
    item = data.day_item(day)
    if item is None:
        return "not_due"
    if day > today:
        return "pending"
    quitting = habit.kind == HabitKind.NEGATIVE
    if day == today and quitting and not data.logs.get(day):
        return "pending"  # no log counts as 0 only once the day closes (R4)
    state = scoring.day_state(
        habit.kind, item.version.minimum, item.version.target, data.values.get(day, 0)
    )
    if state != scoring.FAILED:
        return state
    if day == today and not quitting:
        return "pending"  # it can still be met; a habit over its limit cannot
    return "protected" if data.protected_on(day) else scoring.FAILED


def _elapsed_ratio(user: Any, start: date, end: date, now: datetime) -> float:
    begin = local_midnight(user, start)
    finish = local_midnight(user, end + timedelta(days=1))
    total = (finish - begin).total_seconds()
    return max(0.0, min(1.0, (now - begin).total_seconds() / total)) if total else 1.0


def own_period(data: HabitDays, day: date) -> tuple[str, Outcome | None, date, date]:
    """The habit's own horizon at `day`, its bounds and its outcome so far."""
    horizon = primary_horizon(data.plan.version_on(day).frequency)
    start, end = (day, day) if horizon == "day" else data.plan.bounds(horizon, day)
    return horizon, data.plan.outcome(horizon, start, end), start, end


def period_progress(data: HabitDays, day: date, now: datetime) -> dict[str, Any]:
    """The period of the habit's own horizon containing `day` (PeriodProgress)."""
    habit = data.habit
    horizon, outcome, start, end = own_period(data, day)
    version = data.plan.version_on(day)
    met_minimum = bool(outcome and outcome.met_minimum) or data.protected_on(day)
    progress = {
        "horizon": horizon,
        "period_start": start,
        "period_end": end,
        "total_value": sum(v for d, v in data.values.items() if start <= d <= end),
        "minimum": version.minimum,
        "target": version.target,
        "due_occurrences": outcome.due if outcome else 0,
        "met_occurrences": outcome.met if outcome else 0,
        "met_minimum": met_minimum,
        "met_target": bool(outcome and outcome.met_target),
    }
    if habit.kind == HabitKind.NEGATIVE:
        window = [day - timedelta(days=n) for n in range(7)]
        progress["at_risk"] = any(
            scoring.day_state(habit.kind, version.minimum, version.target, data.values.get(d, 0))
            == scoring.FAILED
            for d in window
            if d >= habit.start_date
        )
    else:
        ratio = _elapsed_ratio(habit.user, start, end, now)
        progress["at_risk"] = not met_minimum and ratio > settings.AT_RISK_ELAPSED_RATIO
    return progress


def calendar_blocks(
    user: Any, habits: list[Habit], day: date, now: datetime
) -> list[dict[str, Any]]:
    from integrations.selectors.calendar import instances_between

    linked: dict[Any, list[Any]] = defaultdict(list)
    for habit in habits:
        if habit.calendar_series_id and not habit.calendar_link_broken:
            linked[habit.calendar_series_id].append(habit.id)
    if not linked:
        return []
    instances = instances_between(
        user, local_midnight(user, day), local_midnight(user, day + timedelta(days=1))
    ).filter(series_id__in=list(linked), is_all_day=False)
    return [
        {
            "instance": i.id,
            "series": i.series_id,
            "title": i.title or i.series.title,
            "start_at": i.start_at,
            "end_at": i.end_at,
            "in_progress": i.start_at <= now < i.end_at,
            "habits": linked[i.series_id],
        }
        for i in instances
    ]


def _today_line(data: HabitDays, day: date) -> dict[str, Any]:
    entries = data.logs.get(day, [])
    item = data.day_item(day)
    state = (
        scoring.day_state(
            data.habit.kind, item.version.minimum, item.version.target, data.values.get(day, 0)
        )
        if item is not None
        else None
    )
    focused = None
    if data.habit.is_session_tracked:
        from focus.models import FocusSession
        from focus.services.sessions import split_by_local_date

        seconds = 0
        user = data.habit.user
        begin, finish = local_midnight(user, day), local_midnight(user, day + timedelta(days=1))
        for session in FocusSession.objects.counted().filter(
            habit=data.habit, started_at__lt=finish, ended_at__gt=begin
        ):
            if session.ended_at is not None:
                seconds += split_by_local_date(
                    user, session.started_at, session.ended_at, session.focused_seconds
                ).get(day, 0)
        focused = seconds // 60
    return {
        "total_value": data.values.get(day, 0),
        "logs_count": len(entries),
        "day_state": state,
        "focused_minutes": focused,
    }


def _habit_line(
    data: HabitDays,
    day: date,
    now: datetime,
    today: date,
    blocks: list[dict[str, Any]],
    routine: dict[str, Any] | None,
) -> dict[str, Any]:
    """How one habit goes on `day` (TodayHabit)."""
    habit = data.habit
    progress = period_progress(data, day, now)
    line_today = _today_line(data, day)
    if habit.kind == HabitKind.NEGATIVE and progress["period_start"] > today:
        # Nothing to stay under yet: no log of a day to come is not a limit kept.
        progress.update(met_minimum=False, met_target=False)
        line_today["day_state"] = None
    version = data.plan.version_on(day)
    if is_counted(version.frequency, version.monthly_mode):
        schedule = habit.schedule(rules=version)
        can_do = day.isoweekday() in schedule.days
        # A habit to quit has its period met from the first day, and still waits for
        # the answer of each of its days (R4).
        due = can_do and (habit.kind == HabitKind.NEGATIVE or not progress["met_minimum"])
    else:
        due = can_do = data.day_item(day) is not None
    block = next(
        (b for b in blocks if habit.id in b["habits"] and (b["in_progress"] or b["end_at"] > now)),
        None,
    )
    return {
        "habit": today_summary_of(habit),
        "is_due_today": due,
        "priority": 0 if block is not None and block["in_progress"] else 1,
        "period": progress,
        "today": line_today,
        "streak": {"current": habit.current_streak, "best": habit.best_streak},
        "calendar_block": block,
        # A list of a weekday the habit skips this time, such as the off week of a
        # biweekly one, waits for its turn.
        "routine": routine if can_do else None,
    }


def today_view(user: Any, day: date | None = None, now: datetime | None = None) -> dict[str, Any]:
    from gamification.models import FreezeStatus, StreakFreeze
    from notifications.models import Notification
    from plans.selectors.routines import routines_of_day
    from plans.selectors.savings import savings_of_day
    from plans.selectors.tasks import tasks_of_day, undated_tasks
    from tracking.models import Milestone
    from vision.selectors.following import measures_of_day

    now = now or timezone.now()
    today = local_today(user, now)
    day = day or today
    habits = live_habits(user, day, active_only=True)  # archived habits never appear
    loaded = load(habits, day - timedelta(days=6), day)
    blocks = calendar_blocks(user, habits, day, now)
    lists = routines_of_day(user, habits, day)
    lines = [
        _habit_line(loaded[habit.id], day, now, today, blocks, lists.get(habit.id))
        for habit in habits
    ]
    lines.sort(key=lambda line: line["priority"])
    due_lines = [line for line in lines if line["is_due_today"]]
    # Nothing is met on a day to come, not even the limit of a habit to quit.
    met = 0 if day > today else sum(1 for line in due_lines if _met_today(line))
    first, last = user.weeks.bounds(day)
    week_days = [
        {key: item[key] for key in ("date", "due", "met", "completion_rate")}
        for item in daily_compliance(user, first, last, now=now)
    ]
    return {
        "date": day,
        "week": week_info(first, last),
        "week_days": week_days,
        "summary": {
            "due": len(due_lines),
            "met": met,
            "pending": len(due_lines) - met,
            "at_risk": sum(1 for line in lines if line["period"]["at_risk"]),
        },
        "wallet": {
            "balance": user.coin_balance,
            "available_freezes": StreakFreeze.objects.filter(
                user=user, status=FreezeStatus.AVAILABLE
            ).count(),
        },
        "habits": lines,
        "tasks": tasks_of_day(user, day, today),
        "undated_tasks": undated_tasks(user, day, today),
        **savings_of_day(user, day, today),
        "measures": measures_of_day(user, day, today),
        "calendar_blocks": blocks,
        "unread_notifications": Notification.objects.filter(
            user=user, read_at__isnull=True
        ).count(),
        "unseen_milestones": Milestone.objects.filter(
            user=user, seen_at__isnull=True, revoked_at__isnull=True, habit__deleted_at__isnull=True
        ).count(),
    }


def _met_today(line: dict[str, Any]) -> bool:
    state = line["today"]["day_state"]
    if state is not None:
        return state in MET_STATES
    period = line["period"]
    # The period of a counted habit to quit may hold with today over its limit.
    over = line["habit"]["kind"] == HabitKind.NEGATIVE and (
        scoring.day_state(
            HabitKind.NEGATIVE, period["minimum"], period["target"], line["today"]["total_value"]
        )
        == scoring.FAILED
    )
    return bool(period["met_minimum"]) and not over


def _closed_times(data: HabitDays, start: date, end: date, today: date) -> dict[str, int]:
    """The times asked for in the counted periods that closed in the range, and those met (R3)."""
    outcomes = [
        data.plan.slot_outcome(item)
        for item in data.judged_items
        if start <= item.slot.end <= end and item.slot.end < today
    ]
    return {
        "met": sum(outcome.met for outcome in outcomes),
        "closed": sum(outcome.required for outcome in outcomes),
    }


def _times_through(data: HabitDays, today: date) -> date:
    """The last day whose times count: a day to come is not a limit kept, nor is today until its
    first log (R4)."""
    quitting = data.habit.kind == HabitKind.NEGATIVE
    return today - timedelta(days=1) if quitting and not data.logs.get(today) else today


def _times_result(data: HabitDays, day: date, status: str, today: date) -> str | None:
    """How a day of a counted form counts in the share of that day; null for any other, such as a
    log on a weekday it does not count."""
    if status not in ("logged", "empty") or not data.counts_on(day):
        return None
    item = next((i for i in data.judged_items if i.slot.start <= day <= i.slot.end), None)
    return times_result(data.plan, item, day, today, logged=status == "logged")


def _occurs(
    data: HabitDays, days: list[date], statuses: list[str], today: date, always: tuple[str, ...]
) -> bool:
    """Whether the habit has a due day, a log or times asked for in the days shown (R3)."""
    return (
        any(status not in ("not_due", "empty") for status in statuses)
        or any(data.logs.get(day) or data.values.get(day, 0) > 0 for day in days)
        or asks_times_in(data.plan, days[0], days[-1], _times_through(data, today), always)
    )


def _week_times(
    data: HabitDays, start: date, end: date, today: date, until: date | None = None
) -> dict[str, int]:
    """How the counted period of a week goes: the one that ends in it, else the one it is part of.
    0 of 0 for a habit with chosen days. No time after `until` counts as met."""
    items = data.judged_items
    own = [i for i in items if start <= i.slot.end <= end] or [
        i for i in items if i.slot.start <= end < i.slot.end
    ]
    through = _times_through(data, today)
    if until is not None:
        through = min(through, until)
    outcomes = [data.plan.slot_outcome(item, through) for item in own]
    return {
        "met": sum(outcome.met for outcome in outcomes),
        "required": sum(outcome.required for outcome in outcomes),
    }


def _week_counters(
    data: HabitDays, cells: list[dict[str, Any]], start: date, end: date, today: date
) -> dict[str, Any]:
    habit = data.habit
    due = [c for c in cells if c["status"] in DUE_STATUSES]
    outcome = data.plan.outcome(WEEK, max(start, habit.start_date), end)
    return {
        "due_days": len(due),
        "met_days": sum(1 for c in due if c["status"] in (*MET_STATES, "protected")),
        "total_value": sum(cell["total_value"] for cell in cells),
        "met_minimum": bool(outcome and outcome.met_minimum),
        "met_target": bool(outcome and outcome.met_target),
        "times": _week_times(data, start, end, today),
        "closed_times": _closed_times(data, start, end, today),
    }


def _cell(data: HabitDays, day: date, today: date) -> dict[str, Any]:
    status = day_status(data, day, today)
    return {
        "date": day,
        "status": status,
        "total_value": data.values.get(day, 0),
        "logs_count": len(data.logs.get(day, [])),
        "times_result": _times_result(data, day, status, today),
    }


def week_view(user: Any, start: date, now: datetime | None = None) -> dict[str, Any]:
    from reports.models import Report

    now = now or timezone.now()
    today = local_today(user, now)
    end = user.weeks.bounds(start)[1]
    days = daterange(start, end)
    habits = live_habits(user, days[-1])
    loaded = load(habits, start, days[-1])
    rows = []
    for habit in habits:
        data = loaded[habit.id]
        cells = [_cell(data, day, today) for day in days]
        rows.append(
            {
                "habit": summary_of(habit),
                "occurs": _occurs(data, days, [c["status"] for c in cells], today, (WEEK,)),
                "cells": cells,
                "counters": _week_counters(data, cells, start, end, today),
            }
        )
    return {
        "week": week_info(start, end),
        "days": days,
        "habits": rows,
        "report_available": Report.objects.filter(
            user=user, horizon="week", period_start=start
        ).exists(),
    }


def daily_compliance(
    user: Any,
    first: date,
    last: date,
    habits: list[Habit] | None = None,
    now: datetime | None = None,
) -> list[dict[str, Any]]:
    """Per-day counts of the day statuses; the rate only covers closed days."""
    now = now or timezone.now()
    habits = live_habits(user, last) if habits is None else habits
    statuses = _statuses(load(habits, first, last), first, last, local_today(user, now))
    return _daily_counts(habits, statuses, first, last)


def _statuses(
    loaded: dict[Any, HabitDays], first: date, last: date, today: date
) -> dict[Any, list[str]]:
    """The status of each day of the range, per habit."""
    days = daterange(first, last)
    return {key: [day_status(data, day, today) for day in days] for key, data in loaded.items()}


def _daily_counts(
    habits: list[Habit], statuses: dict[Any, list[str]], first: date, last: date
) -> list[dict[str, Any]]:
    out = []
    for index, day in enumerate(daterange(first, last)):
        counts = dict.fromkeys(("met", "partial", "missed", "relapse", "protected", "pending"), 0)
        for habit in habits:
            status = statuses[habit.id][index]
            if status in MET_STATES:
                counts["met"] += 1
                counts["partial"] += status == scoring.PARTIAL
            elif status == scoring.FAILED:
                counts["relapse" if habit.kind == HabitKind.NEGATIVE else "missed"] += 1
            elif status in counts:
                counts[status] += 1
        due = counts["met"] + counts["missed"] + counts["relapse"]
        due += counts["protected"] + counts["pending"]
        closed = due - counts["pending"]
        out.append(
            {
                "date": day,
                "due": due,
                "met": counts["met"],
                "partial": counts["partial"],
                "missed": counts["missed"],
                "relapse": counts["relapse"],
                "protected": counts["protected"],
                "completion_rate": (
                    round((counts["met"] + counts["protected"]) / closed, 4) if closed else None
                ),
            }
        )
    return out


def _weeks_of(user: Any, first: date, last: date) -> list[tuple[date, date]]:
    """The bounds of each week with a day in the range, by the history of the week start day."""
    weeks = [user.weeks.bounds(first)]
    while weeks[-1][1] < last:
        weeks.append(user.weeks.bounds(weeks[-1][1] + timedelta(days=1)))
    return weeks


def _month_week(
    data: HabitDays,
    statuses: list[str],
    week: tuple[date, date],
    month: tuple[date, date],
    today: date,
) -> dict[str, Any]:
    """How a habit goes in the days of a week that are in the month, so the weeks add up to it."""
    first, last = month
    start, end = max(week[0], first), min(week[1], last)
    own = statuses[(start - first).days : (end - first).days + 1]
    due = [status for status in own if status in DUE_STATUSES]
    return {
        "occurs": _occurs(data, daterange(start, end), own, today, (WEEK,)),
        "due_days": len(due),
        "met_days": sum(1 for status in due if status in (*MET_STATES, "protected")),
        "times": _week_times(data, start, end, today, until=end if end < week[1] else None),
        "closed_times": _closed_times(data, start, end, today),
    }


def month_view(user: Any, year: int, month: int, now: datetime | None = None) -> dict[str, Any]:
    first, last = period_bounds(MONTHLY, date(year, month, 1), user.weeks)
    today = local_today(user, now or timezone.now())
    habits = live_habits(user, last)
    loaded = load(habits, first, last)
    statuses = _statuses(loaded, first, last, today)
    days = daterange(first, last)
    weeks = _weeks_of(user, first, last)
    return {
        "year": year,
        "month": month,
        "days": _daily_counts(habits, statuses, first, last),
        "weeks": [week_info(*week) for week in weeks],
        "habits": [
            {
                "habit": summary_of(habit),
                "occurs": _occurs(loaded[habit.id], days, statuses[habit.id], today, (WEEK, MONTH)),
                "statuses": statuses[habit.id],
                "times_results": [
                    _times_result(loaded[habit.id], day, status, today)
                    for day, status in zip(days, statuses[habit.id], strict=True)
                ],
                "values": [loaded[habit.id].values.get(day, 0) for day in days],
                "closed_times": _closed_times(loaded[habit.id], first, last, today),
                "weeks": [
                    _month_week(loaded[habit.id], statuses[habit.id], week, (first, last), today)
                    for week in weeks
                ],
            }
            for habit in habits
        ],
    }


# The periods a trend covers, the one asked for included.
TREND_PERIODS = {WEEKLY: 8, MONTHLY: 6}


def trend_view(user: Any, frequency: str, day: date, now: datetime | None = None) -> dict[str, Any]:
    """The due days met by each habit in the last weeks or months, up to the one of `day`, plus the
    times of the counted periods that closed in each.

    `comparison` holds the days of the period before that are as far in it as today is in an open
    one, so half a week is never compared with a whole week."""
    now = now or timezone.now()
    today = local_today(user, now)
    periods = [period_bounds(frequency, day, user.weeks)]
    while len(periods) < TREND_PERIODS[frequency]:
        before = periods[0][0] - timedelta(days=1)
        periods.insert(0, period_bounds(frequency, before, user.weeks))
    start, end = periods[-1]
    compared = periods[-2]
    if today < end:
        compared = (compared[0], min(compared[1], compared[0] + (today - start)))
    first = periods[0][0]
    habits = live_habits(user, end)
    loaded = load(habits, first, end)
    statuses = _statuses(loaded, first, end, today)

    def counts(habit: Habit, bounds: tuple[date, date]) -> dict[str, int]:
        begin, finish = ((edge - first).days for edge in bounds)
        found = statuses[habit.id][begin : finish + 1]
        times = _closed_times(loaded[habit.id], *bounds, today)
        return {
            "met": times["met"] + sum(1 for s in found if s in (*MET_STATES, "protected")),
            "closed": times["closed"]
            + sum(1 for s in found if s in DUE_STATUSES and s != "pending"),
        }

    return {
        "periods": [{"start": begin, "end": finish} for begin, finish in periods],
        "comparison": {"start": compared[0], "end": compared[1]},
        "habits": [
            {
                "habit": summary_of(habit),
                "counts": [counts(habit, bounds) for bounds in periods],
                "comparison": counts(habit, compared),
            }
            for habit in habits
        ],
    }


def day_habit_view(
    user: Any, day: date, habit_id: Any, now: datetime | None = None
) -> dict[str, Any] | None:
    """One habit on `day` as Today shows it, archived ones included; None when it is not theirs or
    had not started."""
    from plans.selectors.routines import routines_of_day

    now = now or timezone.now()
    habit = next((h for h in live_habits(user, day) if h.id == habit_id), None)
    if habit is None:
        return None
    data = load([habit], day - timedelta(days=6), day)[habit.id]
    blocks = calendar_blocks(user, [habit], day, now)
    routine = routines_of_day(user, [habit], day).get(habit.id)
    return _habit_line(data, day, now, local_today(user, now), blocks, routine)


def day_view(user: Any, day: date, now: datetime | None = None) -> dict[str, Any]:
    from focus.models import FocusSession
    from integrations.selectors.calendar import instances_between

    now = now or timezone.now()
    today = local_today(user, now)
    habits = live_habits(user, day)
    loaded = load(habits, day, day)
    begin, finish = local_midnight(user, day), local_midnight(user, day + timedelta(days=1))
    sessions: dict[Any, list[Any]] = defaultdict(list)
    for session in (
        FocusSession.objects.counted()
        .filter(user=user, habit__in=habits, started_at__lt=finish)
        .exclude(ended_at__lte=begin)
        .order_by("started_at")
    ):
        sessions[session.habit_id].append(session)
    lines: list[dict[str, Any]] = []
    for habit in habits:
        data = loaded[habit.id]
        lines.append(
            {
                "habit": summary_of(habit),
                "status": day_status(data, day, today),
                "total_value": data.values.get(day, 0),
                "logs": data.logs.get(day, []),
                "sessions": sessions.get(habit.id, []),
            }
        )
    return {"date": day, "habits": lines, "events": list(instances_between(user, begin, finish))}
