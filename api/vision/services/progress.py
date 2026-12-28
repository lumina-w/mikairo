"""Current value, progress and expected pace of an objective (R32)."""

from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from django.db.models import Count, Q

from core.enums import OPEN_OBJECTIVE, MetricDirection, MetricUnit, ObjectiveStatus
from core.time import local_today
from vision.models import Objective

HUNDRED = Decimal(100)
CENT = Decimal("0.01")
ZERO = Decimal("0.00")


def _pct(value: Decimal) -> Decimal:
    return min(max(value, Decimal(0)), HUNDRED).quantize(CENT, rounding=ROUND_HALF_UP)


def value_on(objective: Objective, day: date) -> int | None:
    """The value at the end of `day`: what the savings plans have, start plus the habit's
    total, or the latest reading."""
    if not objective.is_measured:
        return None
    start = objective.start_value or 0
    if objective.habit_id is not None:
        from tracking.services.evaluation import day_values

        habit: Any = objective.habit
        last = min(day, objective.deadline)
        return start + sum(day_values(habit, objective.first_day, last).values())
    if objective.unit == MetricUnit.MONEY:
        from plans.services.savings import saved_on

        saved = saved_on(objective, day)
        if saved is not None:
            return saved
    latest = (
        objective.readings.filter(local_date__lte=day)
        .order_by("-local_date")
        .values_list("value", flat=True)
        .first()
    )
    return start if latest is None else latest


def reached(objective: Objective, value: int | None, level: int | None) -> bool:
    if value is None or level is None:
        return False
    return value <= level if objective.direction == MetricDirection.DOWN else value >= level


def _task_progress(objective: Objective) -> Decimal:
    """An achievement moves with the tasks of its checkpoints and of the goals that
    come from them (flow 22, decision 7)."""
    from plans.models import Task

    counts = Task.objects.filter(
        Q(checkpoint__objective=objective) | Q(goal__checkpoint__objective=objective),
        deleted_at__isnull=True,
    ).aggregate(all=Count("id"), done=Count("id", filter=Q(done_at__isnull=False)))
    if not counts["all"]:
        return ZERO
    return _pct(Decimal(counts["done"]) * HUNDRED / Decimal(counts["all"]))


def objective_progress(objective: Objective) -> Decimal:
    if objective.status == ObjectiveStatus.ACHIEVED:
        return HUNDRED.quantize(CENT)
    if not objective.is_measured:
        return _task_progress(objective)
    if objective.current_value is None:
        return ZERO
    start = objective.start_value or 0
    span = (objective.target or 0) - start
    if span == 0:
        return ZERO
    return _pct(Decimal(objective.current_value - start) * HUNDRED / Decimal(span))


def expected_pct(objective: Objective, today: date) -> Decimal:
    """The share of the objective's days already gone (today is not gone yet). One that has
    not started expects nothing (flow 27)."""
    if objective.status == ObjectiveStatus.PLANNED:
        return ZERO
    total = (objective.deadline - objective.first_day).days + 1
    gone = min(max((today - objective.first_day).days, 0), total)
    return _pct(Decimal(gone) * HUNDRED / Decimal(total))


def vision_progress(objectives: list[Objective]) -> Decimal:
    counted = [o for o in objectives if o.status != ObjectiveStatus.DROPPED]
    if not counted:
        return ZERO
    return _pct(sum((o.progress_pct for o in counted), Decimal(0)) / len(counted))


def refresh_objective(objective: Objective, today: date | None = None) -> Objective:
    """Saves only a change, so a refresh does not move the sync pull for nothing."""
    today = today or local_today(objective.user)
    before = (objective.current_value, objective.progress_pct)
    objective.current_value = value_on(objective, today)
    objective.progress_pct = objective_progress(objective)
    if (objective.current_value, objective.progress_pct) != before:
        objective.save(update_fields=["current_value", "progress_pct", "updated_at"])
    return objective


def refresh_for_tasks(checkpoint: Any) -> None:
    objective = checkpoint.objective
    if not objective.is_measured and objective.is_open:
        refresh_objective(objective)


def refresh_for_habit(habit: Any) -> None:
    for objective in (
        Objective.objects.live()
        .filter(habit=habit, status__in=OPEN_OBJECTIVE)
        .select_related("user", "habit")
    ):
        refresh_objective(objective)
