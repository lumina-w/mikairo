"""Report content (R11, R29, flow 17): one payload per user, horizon and period.

Every figure is kept per habit line, so the device pools any filter with the
same group rule (`group`). Closed periods read the stored period results;
the current period (`preview`) evaluates the plans on request.
"""

import json
from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from django.core.serializers.json import DjangoJSONEncoder
from django.db.models import Count, Max, Q, Sum
from django.utils import timezone

from core.enums import GoalHorizon, GoalStatus, MeasureUnit
from core.periods import numbering_day, week_number
from core.time import local_midnight, local_today
from habits.models import Habit, HabitArchivedRange, HabitConfigVersion
from habits.schedule import DAY, HORIZONS, MONTH, QUARTER, WEEK, YEAR, horizon_bounds
from tracking import scoring
from tracking.models import HabitLog, PeriodResult

REPORT_HORIZONS = (WEEK, MONTH, QUARTER, YEAR)
NOT_EVALUATED = "not_evaluated"
GOAL_HORIZONS = {
    WEEK: (GoalHorizon.WEEKLY,),
    MONTH: (GoalHorizon.WEEKLY, GoalHorizon.MONTHLY),
    QUARTER: (GoalHorizon.WEEKLY, GoalHorizon.MONTHLY, GoalHorizon.QUARTERLY),
    # Up to three goals a week would bury the ones that tell a year.
    YEAR: (GoalHorizon.MONTHLY, GoalHorizon.QUARTERLY),
}
PACE_UNITS = {MeasureUnit.MINUTES, MeasureUnit.METERS}
CENT = Decimal("0.01")


@dataclass(frozen=True)
class Result:
    """One evaluated period of a habit, stored or computed on request."""

    start: date
    state: str
    due: int
    met: int
    at_target: int
    required: int
    total: int
    protected: bool = False


def period_of(user: Any, horizon: str, day: date) -> tuple[date, date]:
    return horizon_bounds(horizon, day, user.weeks)


def is_period_start(user: Any, horizon: str, day: date) -> bool:
    return period_of(user, horizon, day)[0] == day


def weeks_of(user: Any, start: date, end: date) -> list[tuple[date, date]]:
    """Decision 5: the weeks whose numbering day (the fourth, R12; the last of a
    transition week, flow 04) falls in the period."""
    cursor = user.weeks.start(start)
    out = []
    while cursor <= end:
        first, last = user.weeks.bounds(cursor)
        if start <= numbering_day(first, last) <= end:
            out.append((first, last))
        cursor = last + timedelta(days=1)
    return out


def periods_in(user: Any, horizon: str, start: date, end: date) -> list[tuple[date, date]]:
    """The calendar months or quarters of a quarter or a year."""
    out = []
    cursor = start
    while cursor <= end:
        first, last = horizon_bounds(horizon, cursor, user.weeks)
        out.append((first, last))
        cursor = last + timedelta(days=1)
    return out


def breakdown(user: Any, horizon: str, start: date, end: date) -> dict[str, list[dict]]:
    def links(inner: str) -> list[dict]:
        return [
            {"period_start": s, "period_end": e} for s, e in periods_in(user, inner, start, end)
        ]

    weeks = weeks_of(user, start, end) if horizon in (MONTH, QUARTER) else []
    return {
        "weeks": [
            {"period_start": s, "period_end": e, "week_number": week_number(s, e)} for s, e in weeks
        ],
        "months": links(MONTH) if horizon in (QUARTER, YEAR) else [],
        "quarters": links(QUARTER) if horizon == YEAR else [],
    }


def _pct(part: int, whole: int) -> float | None:
    if whole <= 0:
        return None
    return float((Decimal(part * 100) / Decimal(whole)).quantize(CENT, rounding=ROUND_HALF_UP))


def _round(value: Decimal | float) -> float:
    exact = value if isinstance(value, Decimal) else Decimal(str(value))
    return float(exact.quantize(CENT, rounding=ROUND_HALF_UP))


def pooled_state(due: int, met: int, at_target: int) -> str | None:
    """R29: approved when met reaches 90% of due, rounded up; at target likewise."""
    if due <= 0:
        return None
    needed = scoring.required_for(scoring.NINETY_PERCENT, due)
    if at_target >= needed:
        return scoring.APPROVED_TARGET
    return scoring.APPROVED if met >= needed else scoring.FAILED


def group(lines: list[dict[str, Any]]) -> dict[str, Any]:
    """The group result of some habit lines (R29). Lines not evaluated stay out."""
    evaluated = [line for line in lines if line["result"] != NOT_EVALUATED]
    due = sum(line["due"] for line in evaluated)
    met = sum(line["met"] for line in evaluated)
    at_target = sum(line["at_target"] for line in evaluated)
    pcts = [line["compliance_pct"] for line in evaluated if line["compliance_pct"] is not None]
    times = [line["time"] for line in lines if line["time"]]
    plans = [line["plan"] for line in lines if line["plan"]]
    return {
        "result": pooled_state(due, met, at_target),
        "due": due,
        "met": met,
        "at_target": at_target,
        "required": scoring.required_for(scoring.NINETY_PERCENT, due),
        "compliance_pct": _pct(met, due),
        "average_pct": (_round(sum(Decimal(str(p)) for p in pcts) / len(pcts)) if pcts else None),
        "habits": len(evaluated),
        "habits_approved": sum(1 for line in evaluated if scoring.is_approved(line["result"])),
        "habits_not_evaluated": len(lines) - len(evaluated),
        "best_streak": max((line["best_streak"] for line in lines), default=0),
        "coins": sum(line["coins"] for line in lines),
        "freezes_used": sum(line["freezes_used"] for line in lines),
        "focused_minutes": sum(t["focused_minutes"] for t in times),
        "scheduled_minutes": sum(t["scheduled_minutes"] for t in times),
        "sessions": sum(p["sessions"] for p in plans),
        "items_planned": sum(p["items_planned"] for p in plans),
        "items_done": sum(p["items_done"] for p in plans),
        "items_moved": sum(p["items_moved"] for p in plans),
        "backlog_done": sum(p["backlog_done"] for p in plans),
    }


def _groups(lines: list[dict[str, Any]], tree: list[tuple[str, str]]) -> list[dict[str, Any]]:
    """Build, quit, every branch in tree order, every goal and label (decision 3)."""
    keys: list[tuple[str, str]] = [("polarity", "build"), ("polarity", "quit"), *tree]
    keys += sorted({("goal", line["goal"]) for line in lines if line["goal"]})
    keys += sorted({("label", line["label"]) for line in lines if line["label"]})
    out = []
    for kind, key in keys:
        selected = [line for line in lines if line[kind] == key]
        if selected:
            out.append({"kind": kind, "key": key, **group(selected)})
    return out


def _tree(habits: list[Habit]) -> list[tuple[str, str]]:
    """Areas, categories and subcategories of the habits, each followed by its children."""
    subs = sorted(
        {h.subcategory for h in habits},
        key=lambda s: (
            s.category.area.sort_order,
            s.category.sort_order,
            s.sort_order,
            s.name_key,
        ),
    )
    out: list[tuple[str, str]] = []
    for sub in subs:
        for item in (("area", sub.category.area.key), ("category", sub.category.key)):
            if item not in out:
                out.append(item)
        out.append(("subcategory", str(sub.id)))
    return out


def _horizons(versions: list[HabitConfigVersion]) -> set[str]:
    return {h for v in versions for h in HORIZONS[v.frequency]}


def _archived_through(ranges: list[tuple[date, date | None]], start: date, end: date) -> bool:
    return any(s <= start and (e is None or e > end) for s, e in ranges)


def _stored(
    user: Any, habits: list[Habit], horizon: str, start: date, end: date
) -> tuple[dict[Any, Result], dict[Any, list[Result]]]:
    from tracking.services.evaluation import rule_of

    own: dict[Any, Result] = {}
    days: dict[Any, list[Result]] = defaultdict(list)
    rows = PeriodResult.objects.filter(user=user, habit__in=habits).filter(
        Q(horizon=horizon, period_end=end, period_start__gte=start)
        | Q(horizon=DAY, period_start__range=(start, end))
    )
    for r in rows.select_related("config_version").order_by("period_start"):
        result = Result(
            r.period_start,
            r.state,
            r.due_occurrences,
            r.met_occurrences,
            r.target_occurrences,
            scoring.required_for(rule_of(r.horizon, r.config_version), r.due_occurrences),
            r.total_value,
            r.protected_by_freeze,
        )
        if r.horizon == DAY:
            days[r.habit_id].append(result)
        else:
            own[r.habit_id] = result
    return own, days


def _live(
    habits: list[Habit], horizon: str, start: date, end: date, today: date
) -> tuple[dict[Any, Result], dict[Any, list[Result]]]:
    from tracking.services.evaluation import plan_for, rule_of

    own: dict[Any, Result] = {}
    days: dict[Any, list[Result]] = defaultdict(list)
    for habit in habits:
        plan = plan_for(habit, today)
        if horizon in plan.horizons():
            outcome = plan.outcome(horizon, max(start, habit.start_date), end)
            if outcome is not None:
                own[habit.id] = Result(
                    start,
                    outcome.state,
                    outcome.due,
                    outcome.met,
                    outcome.at_target,
                    scoring.required_for(rule_of(horizon, outcome.version), outcome.due),
                    outcome.total_value,
                )
        if DAY in plan.horizons():
            day = max(start, habit.start_date)
            while day <= min(end, today - timedelta(days=1)):
                outcome = plan.outcome(DAY, day, day)
                if outcome is not None:
                    days[habit.id].append(
                        Result(
                            day,
                            outcome.state,
                            1,
                            outcome.met,
                            outcome.at_target,
                            1,
                            outcome.total_value,
                        )
                    )
                day += timedelta(days=1)
    return own, days


def _year(
    user: Any, habits: list[Habit], start: date, end: date, today: date, live: bool
) -> tuple[dict[Any, Result], dict[Any, list[Result]]]:
    """No habit is evaluated on a year: it pools its quarters (R29), each one as its
    quarterly report counts it, with the result of the quarter or else its days."""
    parts: dict[Any, list[Result]] = defaultdict(list)
    days: dict[Any, list[Result]] = defaultdict(list)
    for first, last in periods_in(user, QUARTER, start, end):
        if live and first > today:
            break
        if live and last >= today:
            own, inside = _live(habits, QUARTER, first, last, today)
        else:
            own, inside = _stored(user, habits, QUARTER, first, last)
        for habit in habits:
            days[habit.id] += inside.get(habit.id, [])
            parts[habit.id] += [own[habit.id]] if habit.id in own else inside.get(habit.id, [])
    pooled: dict[Any, Result] = {}
    for habit_id, results in parts.items():
        due = sum(r.due for r in results)
        met = sum(r.met for r in results)
        at_target = sum(r.at_target for r in results)
        state = pooled_state(due, met, at_target)
        if state is not None:
            pooled[habit_id] = Result(
                start,
                state,
                due,
                met,
                at_target,
                scoring.required_for(scoring.NINETY_PERCENT, due),
                sum(r.total for r in results),
                any(r.protected for r in results),
            )
    return pooled, days


def _best_streaks(habit_ids: list[Any], end: date) -> dict[Any, int]:
    rows = (
        PeriodResult.objects.filter(habit_id__in=habit_ids, is_primary=True, period_end__lte=end)
        .values("habit_id")
        .annotate(best=Max("streak_after"))
    )
    return {row["habit_id"]: int(row["best"] or 0) for row in rows}


def planned_minutes(
    user: Any, series_ids: list[Any], start: datetime, end: datetime
) -> dict[Any, int]:
    """R17: durations of non-cancelled, timed instances of each series in the range."""
    from integrations.models import CalendarEventInstance

    out: dict[Any, int] = {}
    for instance in CalendarEventInstance.objects.filter(
        user=user, series_id__in=series_ids, start_at__lt=end, end_at__gt=start, is_all_day=False
    ).exclude(status="cancelled"):
        overlap = min(instance.end_at, end) - max(instance.start_at, start)
        out[instance.series_id] = out.get(instance.series_id, 0) + int(
            overlap.total_seconds() // 60
        )
    return out


def _sessions(
    user: Any, habits: list[Habit], first: date, last: date
) -> tuple[dict[Any, dict], dict[Any, dict]]:
    """Focused against scheduled minutes (R17, R29) and session plans (R27) per calendar habit.

    The minutes of a session across midnight split between its days (R16); the session
    and its plan count once, in the period where it started."""
    from focus.models import BacklogItem, SessionPlanItem
    from focus.services.sessions import minutes_by_day, sessions_between

    tracked = [h for h in habits if h.is_session_tracked]
    if not tracked:
        return {}, {}
    start, end = local_midnight(user, first), local_midnight(user, last + timedelta(days=1))
    timed = sessions_between(user, tracked, first, last)
    sessions = [s for s in timed if s.started_at >= start]
    moved = dict(
        SessionPlanItem.objects.filter(session__in=sessions, is_deleted=False, moved=True)
        .values_list("session__habit_id")
        .annotate(n=Count("id"))
    )
    backlog = dict(
        BacklogItem.objects.filter(
            habit__in=tracked, deleted_at__isnull=True, done_at__gte=start, done_at__lt=end
        )
        .values_list("habit_id")
        .annotate(n=Count("id"))
    )
    scheduled = planned_minutes(
        user, [h.calendar_series_id for h in tracked if h.calendar_series_id], start, end
    )
    time: dict[Any, dict] = {}
    plans: dict[Any, dict] = {}
    for habit in tracked:
        own = [s for s in sessions if s.habit_id == habit.id]
        time[habit.id] = {
            "focused_minutes": sum(
                minutes_by_day(
                    user, [s for s in timed if s.habit_id == habit.id], first, last
                ).values()
            ),
            "scheduled_minutes": scheduled.get(habit.calendar_series_id, 0),
        }
        plans[habit.id] = {
            "sessions": len(own),
            "items_planned": sum(s.planned_items for s in own),
            "items_done": sum(s.done_items for s in own),
            "items_moved": moved.get(habit.id, 0),
            "backlog_done": backlog.get(habit.id, 0),
        }
    return time, plans


def _extra(
    user: Any, habit: Habit, horizon: str, start: date, end: date, logs: list[HabitLog]
) -> dict[str, Any] | None:
    """R25: the extra unit's total, averages and trend, and the pace of Time and Distance."""
    if not habit.extra_unit:
        return None
    carried = [log for log in logs if log.extra_value is not None]
    total = sum(log.extra_value or 0 for log in carried)
    by_day: dict[date, int] = defaultdict(int)
    for log in carried:
        by_day[log.local_date] += log.extra_value or 0
    if horizon == WEEK:
        trend = [
            {"period_start": d, "value": by_day.get(d, 0)}
            for d in (start + timedelta(days=i) for i in range(7))
        ]
    else:
        spans = (
            periods_in(user, MONTH, start, end) if horizon == YEAR else weeks_of(user, start, end)
        )
        trend = [
            {
                "period_start": s,
                "value": sum(v for d, v in by_day.items() if max(s, start) <= d <= min(e, end)),
            }
            for s, e in spans
        ]
    pace = None
    if {habit.unit, habit.extra_unit} == PACE_UNITS:
        minutes = sum(
            log.value if habit.unit == MeasureUnit.MINUTES else log.extra_value or 0
            for log in carried
        )
        meters = sum(
            log.value if habit.unit == MeasureUnit.METERS else log.extra_value or 0
            for log in carried
        )
        if minutes and meters:
            pace = _round(Decimal(minutes) * 1000 / Decimal(meters))
    days = (end - start).days + 1
    return {
        "unit": habit.extra_unit,
        "total": total,
        "logs": len(carried),
        "average_per_log": _round(Decimal(total) / len(carried)) if carried else None,
        "average_per_day": _round(Decimal(total) / days),
        "trend": trend,
        "pace_min_per_km": pace,
    }


def _line(habit: Habit, own: Result | None, days: list[Result]) -> dict[str, Any]:
    required: int | None
    if own is not None:
        source, result = "horizon", own.state
        due, met, at_target, total = own.due, own.met, own.at_target, own.total
        required, protected = own.required, own.protected
    elif days:
        source = "days"
        due = len(days)
        met = sum(d.met for d in days)
        at_target = sum(d.at_target for d in days)
        total = sum(d.total for d in days)
        result = pooled_state(due, met, at_target) or NOT_EVALUATED
        required = scoring.required_for(scoring.NINETY_PERCENT, due)
        protected = any(d.protected for d in days)
    else:
        source, result = None, NOT_EVALUATED
        due = met = at_target = total = 0
        required = None
        protected = False
    sub = habit.subcategory
    return {
        "habit": str(habit.id),
        "title": habit.title,
        "kind": habit.kind,
        "polarity": sub.polarity,
        "unit": habit.unit,
        "frequency": habit.frequency,
        "area": sub.category.area.key,
        "category": sub.category.key,
        "subcategory": str(sub.id),
        "goal": str(habit.goal_id) if habit.goal_id else None,
        "label": str(habit.label_id) if habit.label_id else None,
        "source": source,
        "result": result,
        "due": due,
        "met": met,
        "at_target": at_target,
        "required": required,
        "compliance_pct": _pct(met, due),
        "total_value": total,
        "average_value": _round(Decimal(total) / due) if due else None,
        "protected_by_freeze": protected,
        "days": [{"date": d.start, "state": d.state, "protected": d.protected} for d in days],
    }


def _goals(user: Any, horizon: str, start: date, end: date, today: date) -> list[dict[str, Any]]:
    """Decision 6: the period's goals and those of shorter horizons ending inside it."""
    from goals.models import Goal
    from goals.services.progress import expected_pct

    at = min(end + timedelta(days=1), today)
    goals = Goal.objects.filter(
        user=user,
        deleted_at__isnull=True,
        horizon__in=GOAL_HORIZONS[horizon],
        period_end__range=(start, end),
    ).exclude(status__in=(GoalStatus.ARCHIVED, GoalStatus.RESCHEDULED))
    return [
        {
            "goal": str(goal.id),
            "title": goal.title,
            "horizon": goal.horizon,
            "period_start": goal.period_start,
            "period_end": goal.period_end,
            "subgoal_of": str(goal.subgoal_of_id) if goal.subgoal_of_id else None,
            "area": goal.area.key,
            "category": goal.category.key if goal.category else None,
            "status": goal.status,
            "progress_pct": float(goal.progress_pct),
            "expected_pct": float(expected_pct(goal, at)),
        }
        for goal in goals.select_related("area", "category").order_by(
            "period_start", "sort_order", "created_at"
        )
    ]


def _coins(user: Any, start: date, end: date) -> tuple[dict[str, int], dict, dict]:
    from gamification.models import CoinTransaction, StreakFreeze

    earned = (
        CoinTransaction.objects.filter(user=user, period_start__range=(start, end))
        .exclude(reason="freeze_purchase")
        .values_list("habit_id")
        .annotate(total=Sum("amount"))
    )
    per_habit = {habit_id: int(total or 0) for habit_id, total in earned}
    freezes = dict(
        StreakFreeze.objects.filter(user=user, used_on_date__range=(start, end))
        .values_list("used_on_habit_id")
        .annotate(n=Count("id"))
    )
    totals = {
        "earned": max(sum(per_habit.values()), 0),
        "freezes_used": sum(freezes.values()),
    }
    return totals, per_habit, freezes


def _heatmap(lines: list[dict[str, Any]], start: date, end: date) -> list[dict[str, Any]]:
    due: dict[date, int] = defaultdict(int)
    met: dict[date, int] = defaultdict(int)
    for line in lines:
        for day in line["days"]:
            due[day["date"]] += 1
            met[day["date"]] += int(day["state"] != scoring.FAILED)
    out = []
    for i in range((end - start).days + 1):
        day = start + timedelta(days=i)
        out.append(
            {"date": day, "due": due[day], "met": met[day], "level": level(met[day], due[day])}
        )
    return out


def level(met: int, due: int) -> int:
    """Heatmap level 0 to 4 of the share of due day occurrences met, from the rounded
    percentage (R3): 1 under 50, 2 under 75, 3 under 90, 4 from 90."""
    if not due or not met:
        return 0
    percent = (200 * met + due) // (2 * due)  # half up, as the web rounds it
    if percent < 50:
        return 1
    if percent < 75:
        return 2
    return 3 if percent < 90 else 4


def build(
    user: Any, horizon: str, start: date, now: datetime | None = None, live: bool = False
) -> dict[str, Any]:
    """The payload of one period; `live` evaluates the plans of the open period."""
    now = now or timezone.now()
    today = local_today(user, now)
    end = period_of(user, horizon, start)[1]
    habits = list(
        Habit.objects.live()
        .filter(user=user, start_date__lte=end)
        .exclude(end_date__lt=start)
        .select_related("user", "subcategory__category__area")
        .order_by("sort_order", "created_at")
    )
    versions: dict[Any, list[HabitConfigVersion]] = defaultdict(list)
    for version in HabitConfigVersion.objects.filter(habit__in=habits).order_by("effective_from"):
        versions[version.habit_id].append(version)
    ranges: dict[Any, list[tuple[date, date | None]]] = defaultdict(list)
    for habit_id, s, e in HabitArchivedRange.objects.filter(habit__in=habits).values_list(
        "habit_id", "starts_on", "ends_on"
    ):
        ranges[habit_id].append((s, e))
    habits = [
        h
        for h in habits
        if versions[h.id] and not _archived_through(ranges[h.id], max(start, h.start_date), end)
    ]
    if horizon == YEAR:
        own, days = _year(user, habits, start, end, today, live)
    elif live:
        own, days = _live(habits, horizon, start, end, today)
    else:
        own, days = _stored(user, habits, horizon, start, end)
    time, plans = _sessions(user, habits, start, end)
    coins, habit_coins, habit_freezes = _coins(user, start, end)
    best = _best_streaks([h.id for h in habits], min(end, today - timedelta(days=1)))
    logs: dict[Any, list[HabitLog]] = defaultdict(list)
    for log in HabitLog.objects.live().filter(
        habit__in=[h for h in habits if h.extra_unit], local_date__range=(start, end)
    ):
        logs[log.habit_id].append(log)
    lines = []
    for habit in habits:
        own_horizon = QUARTER if horizon == YEAR else horizon
        evaluable = bool(_horizons(versions[habit.id]) & {own_horizon, DAY})
        line = _line(habit, own.get(habit.id), days.get(habit.id, []))
        if line["result"] == NOT_EVALUATED and evaluable:
            continue  # nothing was due: archived, ended or not started in the period
        line["best_streak"] = best.get(habit.id, 0)
        line["coins"] = habit_coins.get(habit.id, 0)
        line["freezes_used"] = habit_freezes.get(habit.id, 0)
        line["time"] = time.get(habit.id)
        line["plan"] = plans.get(habit.id)
        line["extra"] = _extra(user, habit, horizon, start, end, logs.get(habit.id, []))
        lines.append(line)
    summary = group(lines)
    summary["coins"] = coins["earned"]
    summary["freezes_used"] = coins["freezes_used"]
    listed = {line["habit"] for line in lines}
    payload = {
        "summary": summary,
        "habits": lines,
        "groups": _groups(lines, _tree([h for h in habits if str(h.id) in listed])),
        "heatmap": _heatmap(lines, start, end),
        "goals": _goals(user, horizon, start, end, today),
        "coins": coins,
        "breakdown": breakdown(user, horizon, start, end),
    }
    # Dates become ISO strings, as the JSON column stores them.
    return json.loads(json.dumps(payload, cls=DjangoJSONEncoder))
