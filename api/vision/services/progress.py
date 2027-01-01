"""Current value, progress and expected pace of an objective (R32)."""

from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

from django.db.models import Count, Q

from core.enums import (
    OPEN_OBJECTIVE,
    MetricDirection,
    MetricUnit,
    ObjectivePace,
    ObjectiveStatus,
)
from core.time import local_today
from vision.models import Objective

HUNDRED = Decimal(100)
CENT = Decimal("0.01")
ZERO = Decimal("0.00")
# Points under the pace that make an objective, an area or the year behind (flow 28).
BEHIND_MARGIN = Decimal(10)
STARTED = (ObjectiveStatus.ACTIVE, ObjectiveStatus.ACHIEVED)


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


def _tasks_of(objective: Objective) -> Any:
    from plans.models import Task

    return Task.objects.filter(
        Q(checkpoint__objective=objective) | Q(goal__checkpoint__objective=objective),
        deleted_at__isnull=True,
    )


def task_counts(objective: Objective) -> tuple[int, int]:
    """Done and all the tasks of its checkpoints and of the goals that come from them."""
    counts = _tasks_of(objective).aggregate(
        all=Count("id"), done=Count("id", filter=Q(done_at__isnull=False))
    )
    return counts["done"], counts["all"]


def _task_progress(objective: Objective) -> Decimal:
    """An achievement moves with its tasks (flow 22, decision 7)."""
    done, total = task_counts(objective)
    return _pct(Decimal(done) * HUNDRED / Decimal(total)) if total else ZERO


def is_met(objective: Objective) -> bool | None:
    """Whether the objective can be achieved (R32): its value reached the target, or all its
    tasks are done. None for an achievement without tasks, which only the user can tell."""
    if objective.is_measured:
        return reached(objective, objective.current_value, objective.target)
    if not has_pace(objective):
        return None
    # Annotated by `objectives_with_details`, as `has_tasks`.
    pending = getattr(objective, "has_pending_tasks", None)
    if pending is None:
        pending = _tasks_of(objective).filter(done_at__isnull=True).exists()
    return not pending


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


def has_pace(objective: Objective) -> bool:
    """An achievement without tasks has nothing to compare: only its checkpoints speak for it."""
    if objective.is_measured:
        return True
    # Annotated by `objectives_with_details`, so a list does not ask one by one.
    known = getattr(objective, "has_tasks", None)
    return bool(_tasks_of(objective).exists() if known is None else known)


def expected_pct(objective: Objective, today: date) -> Decimal:
    """The share already gone of the days from its start to its deadline (today is not gone
    yet). One that has not started, or without a pace, expects nothing (flows 27 and 28)."""
    if objective.status == ObjectiveStatus.ACHIEVED:
        return HUNDRED.quantize(CENT)
    if objective.status == ObjectiveStatus.PLANNED or not has_pace(objective):
        return ZERO
    first = objective.started_on or objective.first_day
    total = (objective.deadline - first).days + 1
    if total <= 0:
        return HUNDRED.quantize(CENT)
    gone = min(max((today - first).days, 0), total)
    return _pct(Decimal(gone) * HUNDRED / Decimal(total))


def pace_between(progress: Decimal, expected: Decimal) -> str:
    behind = expected - progress > BEHIND_MARGIN
    return ObjectivePace.BEHIND if behind else ObjectivePace.ON_PACE


def pace_of(objective: Objective, today: date) -> str | None:
    """Whether an objective in progress is behind, or None when it has no pace."""
    if objective.status != ObjectiveStatus.ACTIVE or not has_pace(objective):
        return None
    return pace_between(objective.progress_pct, expected_pct(objective, today))


def started(objectives: list[Objective]) -> list[Objective]:
    """The ones the year counts: neither to start nor dropped (flow 28, decision 4)."""
    return [o for o in objectives if o.status in STARTED]


def _average(values: list[Decimal]) -> Decimal:
    return _pct(sum(values, Decimal(0)) / len(values)) if values else ZERO


def vision_progress(objectives: list[Objective]) -> Decimal:
    return _average([o.progress_pct for o in started(objectives)])


def vision_expected(objectives: list[Objective], today: date) -> Decimal:
    return _average([expected_pct(o, today) for o in started(objectives)])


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
    """A total that grew comes from a new log or session, so it can achieve the objective."""
    from vision.services.visions import achieve_recorded

    for objective in (
        Objective.objects.live()
        .filter(habit=habit, status__in=OPEN_OBJECTIVE)
        .select_related("user", "habit", "vision__user")
    ):
        before = objective.current_value or 0
        refresh_objective(objective)
        if (objective.current_value or 0) > before:
            achieve_recorded(objective, _day_of_total(objective))


def _day_of_total(objective: Objective) -> date:
    """The day the total of its habit reached the target, or today when it has not."""
    from tracking.services.evaluation import day_values

    today = local_today(objective.user)
    habit: Any = objective.habit
    total = objective.start_value or 0
    values = day_values(habit, objective.first_day, min(today, objective.deadline))
    for day in sorted(values):
        total += values[day]
        if reached(objective, total, objective.target):
            return day
    return today
