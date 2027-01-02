from datetime import date
from typing import Any

from django.db.models import Prefetch, QuerySet

from core.enums import CheckpointSpan, GoalHorizon
from goals.models import Goal, GoalMetric
from habits.models import Habit
from vision.models import Checkpoint


def goals_for(user: Any) -> QuerySet[Goal]:
    """Live parent goals with their live sub-goals, metrics and linked habit ids."""
    metrics = Prefetch(
        "metrics",
        queryset=GoalMetric.objects.filter(deleted_at__isnull=True),
        to_attr="live_metrics",
    )
    habits = Prefetch(
        "habits", queryset=Habit.objects.live().only("id", "goal_id"), to_attr="live_habits"
    )
    subgoals = Prefetch(
        "subgoals",
        queryset=Goal.objects.live()
        .select_related("category", "user", "subgoal_of")
        .prefetch_related(metrics, habits),
        to_attr="live_subgoals",
    )
    stages = Prefetch(
        "objective__checkpoints",
        queryset=Checkpoint.objects.filter(
            deleted_at__isnull=True, span=CheckpointSpan.QUARTER
        ).prefetch_related(
            Prefetch(
                "goals",
                queryset=Goal.objects.live().filter(
                    subgoal_of__isnull=True, horizon=GoalHorizon.QUARTERLY
                ),
                to_attr="quarter_goals",
            )
        ),
        to_attr="quarter_stages",
    )
    return (
        Goal.objects.live()
        .filter(user=user, subgoal_of__isnull=True)
        .select_related("area", "category", "user", "objective", "parent__parent")
        .prefetch_related(metrics, habits, subgoals, stages)
    )


def quarter_of(goal: Goal) -> dict[str, Any] | None:
    """What a month or a week of `goals_for` is for in its quarter (R34): the quarterly
    objective above it or, by the date it starts, the quarter checkpoint of its objective
    of the year with the quarterly objective it became. None when nothing says what is
    expected of that quarter."""
    if goal.horizon == GoalHorizon.QUARTERLY:
        return None
    above = goal.parent
    if above is not None and above.horizon == GoalHorizon.MONTHLY:
        above = above.parent
    if above is not None and above.deleted_at is None:
        return _quarter(above.period_start, goal=above, checkpoint=above.checkpoint_id)
    objective = goal.objective
    if objective is None or objective.deleted_at is not None:
        return None
    for stage in objective.quarter_stages:  # type: ignore[attr-defined]
        if not stage.period_start <= goal.period_start <= stage.period_end:
            continue
        became = next(
            (row for row in stage.quarter_goals if row.period_start == stage.period_start), None
        )
        if became is not None:
            return _quarter(stage.period_start, goal=became, checkpoint=stage.id)
        if stage.expected_text or stage.expected_value is not None:
            return _quarter(
                stage.period_start,
                checkpoint=stage.id,
                title=stage.expected_text or None,
                expected_value=stage.expected_value,
                unit=objective.unit,
                currency=objective.currency,
            )
    return None


def _quarter(
    period_start: date, *, goal: Goal | None = None, checkpoint: Any = None, **stage: Any
) -> dict[str, Any]:
    return {
        "period_start": period_start,
        "goal": goal.id if goal is not None else None,
        "checkpoint": checkpoint,
        "title": goal.title if goal is not None else None,
        "expected_value": None,
        "unit": None,
        "currency": None,
        **stage,
    }
