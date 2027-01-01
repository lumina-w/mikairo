"""Metric values and goal progress (flow 14, decisions 2 and 3; ADR 0019 section 8).

Outcome metrics take the value of their latest reading. Process metrics are
computed from the linked habit over the goal's counted days, `first_day` to
the deadline: compliance is the share of the habit's due occurrences in those
days that reached its minimum (every occurrence of the range is due, so it
grows as the days go by); total is the sum of its logged values; plan
progress reads the backlogs of the goal's calendar habits (flow 15, decision
5). Progress is capped at 100%, and a goal's progress is the average of its
own metrics.
"""

from collections.abc import Callable
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal
from functools import partial
from typing import Any

from core.enums import GoalStatus, MetricDirection, MetricKind, ProcessSource
from core.time import local_midnight, local_today
from goals.models import Goal, GoalMetric, MetricReading

HUNDRED = Decimal(100)
CENT = Decimal("0.01")
CLOSING_WINDOW_DAYS = 3


def _pct(value: Decimal) -> Decimal:
    return min(max(value, Decimal(0)), HUNDRED).quantize(CENT, rounding=ROUND_HALF_UP)


def metric_progress(metric: GoalMetric, current: int | None) -> Decimal:
    """Outcome: (current - start) / (target - start); process: current / target."""
    if current is None:
        return Decimal("0.00")
    if metric.kind == MetricKind.OUTCOME:
        start = metric.start_value or 0
        span = metric.target - start
        if span == 0:
            return Decimal("0.00")
        return _pct(Decimal(current - start) * HUNDRED / Decimal(span))
    if metric.target <= 0:
        return Decimal("0.00")
    return _pct(Decimal(current) * HUNDRED / Decimal(metric.target))


def _reached(metric: GoalMetric, level: int) -> bool:
    current = metric.current_value
    if current is None:
        return False
    if metric.kind == MetricKind.OUTCOME and metric.direction == MetricDirection.DOWN:
        return current <= level
    return current >= level


def reached_minimum(metric: GoalMetric) -> bool:
    return _reached(metric, metric.minimum)


def reached_target(metric: GoalMetric) -> bool:
    return _reached(metric, metric.target)


def expected_pct(goal: Goal, today: date) -> Decimal:
    """The share of the goal's counted days already gone (today is not gone yet)."""
    total = (goal.deadline - goal.first_day).days + 1
    if total <= 0:
        return HUNDRED.quantize(CENT)
    gone = min(max((today - goal.first_day).days, 0), total)
    return _pct(Decimal(gone) * HUNDRED / Decimal(total))


def closing_ends_on(goal: Goal) -> date:
    """Last day of the closing window: three days after the latest deadline of
    the goal and its sub-goals (decision 1)."""
    owner = goal.subgoal_of or goal
    deadlines = [owner.deadline, *owner.subgoals.live().values_list("deadline", flat=True)]
    return max(deadlines) + timedelta(days=CLOSING_WINDOW_DAYS)


def _latest_reading(metric: GoalMetric) -> int | None:
    """The value of the latest day; on the starting day a recorded value wins."""
    return (
        MetricReading.objects.filter(metric=metric)
        .order_by("-local_date", "is_start", "-created_at")
        .values_list("value", flat=True)
        .first()
    )


def compliance_slots(
    habit: Any, first_day: date, deadline: date
) -> tuple[list[Any], dict[date, int], Callable[[Any, dict[date, int]], Any]]:
    """The habit's slots inside the counted days, its values and how a slot is scored with some
    values."""
    from tracking import scoring
    from tracking.services.evaluation import _allowed, plan_for

    plan = plan_for(habit, deadline)
    items = [
        i
        for i in plan.items
        if first_day <= i.slot.start
        and i.slot.end <= deadline
        and not plan.touches_archive(i.slot.start, i.slot.end)
    ]

    def outcome(item: Any, values: dict[date, int]) -> Any:
        return scoring.slot_outcome(
            habit.kind,
            item.version.minimum,
            item.version.target,
            item.slot,
            values,
            partial(_allowed, item.schedule),
        )

    return items, plan.values, outcome


def _compliance(habit: Any, first_day: date, deadline: date) -> int:
    if habit.start_date > deadline:
        return 0
    items, values, outcome = compliance_slots(habit, first_day, deadline)
    outcomes = [outcome(item, values) for item in items]
    due = sum(o.required for o in outcomes)
    if due == 0:
        return 0
    return sum(o.met for o in outcomes) * 100 // due


def _total(habit: Any, first_day: date, deadline: date) -> int:
    from tracking.services.evaluation import day_values

    return sum(day_values(habit, first_day, deadline).values())


def _done_share(goal: Goal, rows: Any) -> int:
    """Rows done in the counted days over the ones pending on the first day plus
    those added until the deadline, in percent."""
    from django.db.models import Count, Q

    start = local_midnight(goal.user, goal.first_day)
    end = local_midnight(goal.user, goal.deadline + timedelta(days=1))
    counts = rows.filter(created_at__lt=end).aggregate(
        counted=Count("id", filter=Q(done_at__isnull=True) | Q(done_at__gte=start)),
        done=Count("id", filter=Q(done_at__gte=start, done_at__lt=end)),
    )
    if not counts["counted"]:
        return 0
    return int(counts["done"] * 100 // counts["counted"])


def plan_rows(goal: Goal) -> Any:
    """The backlog items of the goal; deleted ones leave both counts.

    The habits are the live calendar habits of the goal and, for a parent
    goal, of its sub-goals.
    """
    from core.enums import LinkType
    from focus.models import BacklogItem

    goal_ids = [goal.id, *goal.subgoals.live().values_list("id", flat=True)]
    return BacklogItem.objects.filter(
        habit__goal_id__in=goal_ids,
        habit__deleted_at__isnull=True,
        habit__link_type=LinkType.CALENDAR,
        deleted_at__isnull=True,
    )


def task_rows(goal: Goal) -> Any:
    """The goal's own tasks, counted as the plan progress counts items (flow 22,
    decision 8)."""
    from plans.models import Task

    return Task.objects.filter(goal=goal, deleted_at__isnull=True)


def savings_objective(goal: Goal) -> Any:
    """The objective whose savings plans the goal reads; a sub-goal, the one of its goal."""
    return (goal.subgoal_of or goal).objective


def _savings_total(goal: Goal) -> int:
    """What the savings plans of its objective put aside in the counted days (flow 24,
    decision 9)."""
    from plans.services.savings import saved_between

    objective = savings_objective(goal)
    if objective is None:
        return 0
    return saved_between(objective, goal.first_day, goal.deadline)


def metric_value(metric: GoalMetric) -> int | None:
    if metric.kind == MetricKind.OUTCOME:
        return _latest_reading(metric)
    if metric.process_source == ProcessSource.PLAN_PROGRESS:
        return _done_share(metric.goal, plan_rows(metric.goal))
    if metric.process_source == ProcessSource.TASK_PROGRESS:
        return _done_share(metric.goal, task_rows(metric.goal))
    if metric.process_source == ProcessSource.SAVINGS_TOTAL:
        return _savings_total(metric.goal)
    if metric.habit_id is None:
        return 0
    from habits.models import Habit

    habit = Habit.objects.filter(id=metric.habit_id).select_related("user").first()
    if habit is None:
        return 0
    goal = metric.goal
    if metric.process_source == ProcessSource.HABIT_COMPLIANCE:
        return _compliance(habit, goal.first_day, goal.deadline)
    return _total(habit, goal.first_day, goal.deadline)


def refresh_goal(goal: Goal) -> Goal:
    """Recompute the values and progress of `goal`'s own metrics and its progress.

    Rows are saved only when something changed, so a refresh does not move
    `change_seq` (and the sync pull) for nothing.
    """
    metrics = list(goal.metrics.filter(deleted_at__isnull=True).select_related("goal"))
    for metric in metrics:
        value = metric_value(metric)
        progress = metric_progress(metric, value)
        if (metric.current_value, metric.progress_pct) != (value, progress):
            metric.current_value, metric.progress_pct = value, progress
            metric.save(update_fields=["current_value", "progress_pct", "updated_at"])
    average = (
        _pct(sum((m.progress_pct for m in metrics), Decimal(0)) / len(metrics))
        if metrics
        else Decimal("0.00")
    )
    if goal.progress_pct != average:
        goal.progress_pct = average
        goal.save(update_fields=["progress_pct", "updated_at"])
    return goal


def refresh_family(goal: Goal) -> None:
    owner = goal.subgoal_of or goal
    for item in [owner, *owner.subgoals.live()]:
        refresh_goal(item)


def refresh_for_habit(habit: Any) -> None:
    """Process metrics of open goals that read `habit` follow its logs."""
    goal_ids = set(
        GoalMetric.objects.filter(
            habit=habit,
            deleted_at__isnull=True,
            kind=MetricKind.PROCESS,
            goal__deleted_at__isnull=True,
            goal__status=GoalStatus.ACTIVE,
        ).values_list("goal_id", flat=True)
    )
    for goal in Goal.objects.filter(id__in=goal_ids):
        refresh_goal(goal)


def refresh_for_backlog(habit: Any) -> None:
    """Plan progress metrics of the open goals that read `habit`'s backlog."""
    if habit.goal_id is None:
        return
    goal = Goal.objects.filter(id=habit.goal_id).select_related("subgoal_of").first()
    if goal is None:
        return
    owner = goal.subgoal_of or goal
    goals = Goal.objects.filter(
        id__in=[owner.id, goal.id],
        deleted_at__isnull=True,
        status=GoalStatus.ACTIVE,
        metrics__process_source=ProcessSource.PLAN_PROGRESS,
        metrics__deleted_at__isnull=True,
    ).distinct()
    for item in goals:
        refresh_goal(item)


def refresh_for_tasks(goal: Goal) -> None:
    """The task metric of an open goal follows its tasks."""
    if (
        goal.status == GoalStatus.ACTIVE
        and goal.metrics.filter(
            deleted_at__isnull=True, process_source=ProcessSource.TASK_PROGRESS
        ).exists()
    ):
        refresh_goal(goal)


def is_due(goal: Goal, today: date | None = None) -> bool:
    """The closing window is open: the latest deadline of the family has passed."""
    today = today or local_today(goal.user)
    return today > closing_ends_on(goal) - timedelta(days=CLOSING_WINDOW_DAYS)
