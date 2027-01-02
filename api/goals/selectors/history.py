"""The value of a computed metric on each counted day (flow 14, step 3).

Nothing is stored: each day applies the rules of `goals.services.progress` to
the data known by the end of that day, as it exists now, so the last day gives
`current_value`. Each source is read once, whatever the number of days.
"""

from collections import defaultdict
from datetime import date, timedelta
from itertools import accumulate
from typing import Any

from django.db.models import Sum

from core.enums import MetricKind, ProcessSource
from core.time import daterange, local_date_of, local_today
from goals.models import Goal, GoalMetric
from goals.services.progress import compliance_slots, plan_rows, savings_objective, task_rows
from habits.models import Habit
from plans.models import SavingsMovement
from tracking.services.evaluation import day_values

Changes = dict[date, int]


def _running(days: list[date], changes: Changes, base: int = 0) -> list[int]:
    return list(accumulate((changes.get(day, 0) for day in days), initial=base))[1:]


def _percent(done: list[int], counted: list[int]) -> list[int]:
    return [part * 100 // total if total else 0 for part, total in zip(done, counted, strict=True)]


def _compliance(habit: Habit, goal: Goal, days: list[date]) -> list[int]:
    """The occurrences met so far over every one due until the deadline."""
    if habit.start_date > goal.deadline:
        return [0] * len(days)
    items, values, outcome = compliance_slots(habit, goal.first_day, goal.deadline)
    due = base = 0
    gained: Changes = defaultdict(int)
    for item in items:
        known: dict[date, int] = {}
        empty = outcome(item, known)
        due += empty.required
        base += empty.met
        met = empty.met
        for day in daterange(item.slot.start, item.slot.end):
            if day not in values:
                continue
            known[day] = values[day]
            now = outcome(item, known).met
            gained[day] += now - met
            met = now
    return _percent(_running(days, gained, base), [due] * len(days))


def _done_share(goal: Goal, rows: Any, days: list[date]) -> list[int]:
    """The rows done so far over the ones added so far that were pending on the first day."""
    counted: Changes = defaultdict(int)
    done: Changes = defaultdict(int)
    first = goal.first_day
    for created_at, done_at in rows.values_list("created_at", "done_at"):
        added = max(local_date_of(goal.user, created_at), first)
        done_on = local_date_of(goal.user, done_at) if done_at else None
        if done_on is not None and done_on < first:
            continue
        counted[added] += 1
        if done_on is not None:
            done[max(done_on, added)] += 1
    return _percent(_running(days, done), _running(days, counted))


def _saved(goal: Goal, days: list[date]) -> list[int]:
    objective = savings_objective(goal)
    if objective is None:
        return [0] * len(days)
    moved = (
        SavingsMovement.objects.filter(
            plan__objective=objective,
            plan__deleted_at__isnull=True,
            local_date__range=(goal.first_day, goal.deadline),
        )
        .order_by()
        .values("local_date")
        .annotate(sum=Sum("amount"))
        .values_list("local_date", "sum")
    )
    return [max(total, 0) for total in _running(days, dict(moved))]


def _values(metric: GoalMetric, days: list[date]) -> list[int]:
    goal = metric.goal
    source = metric.process_source
    if source == ProcessSource.PLAN_PROGRESS:
        return _done_share(goal, plan_rows(goal), days)
    if source == ProcessSource.TASK_PROGRESS:
        return _done_share(goal, task_rows(goal), days)
    if source == ProcessSource.SAVINGS_TOTAL:
        return _saved(goal, days)
    if metric.habit_id is None:
        return []
    habit = Habit.objects.filter(id=metric.habit_id).select_related("user").first()
    if habit is None:
        return []
    if source == ProcessSource.HABIT_COMPLIANCE:
        return _compliance(habit, goal, days)
    return _running(days, day_values(habit, goal.first_day, goal.deadline))


def metric_history(metric: GoalMetric) -> list[dict[str, date | int]]:
    """One value per day, oldest first, up to today or the deadline.

    Empty when the metric is not computed, before the first counted day and when
    the data no longer adds up to the value of the metric: a closed goal keeps
    its final value while its habits, items and tasks can still change.
    """
    goal = metric.goal
    last = min(local_today(goal.user), goal.deadline)
    if metric.kind != MetricKind.PROCESS or last < goal.first_day:
        return []
    days = [goal.first_day + timedelta(days=i) for i in range((last - goal.first_day).days + 1)]
    values = _values(metric, days)
    if not values or values[-1] != metric.current_value:
        return []
    return [{"local_date": day, "value": value} for day, value in zip(days, values, strict=True)]
