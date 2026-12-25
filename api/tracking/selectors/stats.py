"""Habit stats and history (GET /habits/{id}/stats and /history)."""

import calendar
from datetime import date
from typing import Any

from django.db.models import QuerySet, Sum

from core.periods import WeekRule, week_bounds
from core.time import local_today
from habits.models import Habit
from habits.schedule import primary_horizon
from tracking.models import HabitLog, PeriodResult
from tracking.services.evaluation import period_progress


def stats_range(period: str, anchor: date, rule: WeekRule) -> tuple[date, date]:
    if period == "week":
        return week_bounds(anchor, rule)
    if period == "month":
        return anchor.replace(day=1), anchor.replace(
            day=calendar.monthrange(anchor.year, anchor.month)[1]
        )
    first_month = 3 * ((anchor.month - 1) // 3) + 1
    last_month = first_month + 2
    return (
        date(anchor.year, first_month, 1),
        date(anchor.year, last_month, calendar.monthrange(anchor.year, last_month)[1]),
    )


def habit_stats(habit: Habit, period: str, anchor: date | None) -> dict[str, Any]:
    today = local_today(habit.user)
    start, end = stats_range(period, anchor or today, habit.user.weeks)
    results = list(
        PeriodResult.objects.filter(
            habit=habit, is_primary=True, period_start__gte=start, period_start__lte=end
        ).order_by("period_start")
    )
    series = [
        {
            "period_start": r.period_start,
            "period_end": r.period_end,
            "total_value": r.total_value,
            "met_minimum": r.met_minimum,
            "met_target": r.met_target,
            "protected_by_freeze": r.protected_by_freeze,
            "is_open": False,
        }
        for r in results
    ]
    due = len(results)
    met = sum(1 for r in results if r.met_minimum)
    met_target = sum(1 for r in results if r.met_target)
    protected = sum(1 for r in results if r.protected_by_freeze)
    total = sum(r.total_value for r in results)

    outcome = period_progress(habit, primary_horizon(habit.frequency), today)
    if outcome is not None and outcome.end >= today and start <= outcome.start <= end:
        series.append(
            {
                "period_start": outcome.start,
                "period_end": outcome.end,
                "total_value": outcome.total_value,
                "met_minimum": outcome.met_minimum,
                "met_target": outcome.met_target,
                "protected_by_freeze": False,
                "is_open": True,
            }
        )
        total += outcome.total_value
        if outcome.met_minimum and habit.kind == "positive":
            due += 1
            met += 1
            met_target += 1 if outcome.met_target else 0

    _add_extra_values(habit, series)
    return {
        "habit": habit.id,
        "period": period,
        "range_start": start,
        "range_end": end,
        "periods_due": due,
        "periods_met": met,
        "periods_met_target": met_target,
        "periods_protected": protected,
        "compliance_rate": round(met / due, 4) if due else None,
        "total_value": total,
        "average_per_period": round(total / len(series), 2) if series else None,
        "focus": None,
        "current_streak": habit.current_streak,
        "best_streak": habit.best_streak,
        "series": series,
    }


def _add_extra_values(habit: Habit, series: list[dict[str, Any]]) -> None:
    """Sets each point's `extra_value`, the sum of its logs' extra unit (null without one)."""
    if not habit.extra_unit or not series:
        for point in series:
            point["extra_value"] = None
        return
    sums = dict(
        HabitLog.objects.live()
        .filter(
            habit=habit,
            local_date__gte=min(p["period_start"] for p in series),
            local_date__lte=max(p["period_end"] for p in series),
            extra_value__isnull=False,
        )
        .values_list("local_date")
        .annotate(total=Sum("extra_value"))
    )
    for point in series:
        point["extra_value"] = sum(
            total
            for day, total in sums.items()
            if point["period_start"] <= day <= point["period_end"]
        )


def history_for(habit: Habit, start: date | None, end: date | None) -> QuerySet[PeriodResult]:
    qs = PeriodResult.objects.filter(habit=habit).select_related("config_version", "habit__user")
    if start:
        qs = qs.filter(period_start__gte=start)
    if end:
        qs = qs.filter(period_start__lte=end)
    return qs.order_by("-period_start")
