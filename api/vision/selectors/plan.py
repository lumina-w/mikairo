"""Everything a quarter of the vision has, objective by objective (flow 26)."""

from collections.abc import Iterable
from datetime import date
from typing import Any

from django.db.models import Count, Q

from core.enums import GoalHorizon, SavingsState
from core.time import local_today
from plans.models import Routine, SavingsPlan, Task
from plans.savings import Figures
from plans.services.savings import with_figures
from vision.models import Objective, Vision
from vision.selectors.visions import objectives_of
from vision.services.checkpoints import state_of
from vision.services.periods import SPAN_MONTHS, quarter_bounds
from vision.services.progress import expected_pct

# Of several savings plans, the state that most needs a look.
STATE_ORDER = (
    SavingsState.OVERDUE,
    SavingsState.BEHIND,
    SavingsState.ON_TIME,
    SavingsState.AHEAD,
    SavingsState.NOT_STARTED,
    SavingsState.COMPLETE,
)
NO_TASKS = {"done": 0, "total": 0, "late": 0}


def vision_plan(vision: Vision, quarter: int) -> dict[str, Any]:
    """Each objective with its checkpoints of the quarter, the half-year first and the months
    last, and what each has.
    The plans of a checkpoint that became the goal of the quarter are the ones of the goal."""
    user = vision.user
    today = local_today(user)
    start, end = quarter_bounds(vision.year, quarter)
    objectives = list(objectives_of(user).filter(vision=vision))
    chosen = {
        o.id: sorted(
            (c for c in o.live_checkpoints if c.period_start <= end and c.period_end >= start),  # type: ignore[attr-defined]
            key=lambda c: (-SPAN_MONTHS[c.span], c.period_start),
        )
        for o in objectives
    }
    goals = {c.id: goal_of_loaded(c) for rows in chosen.values() for c in rows}
    owned = [goal.id for goal in goals.values() if goal is not None]
    tasks = _task_counts(goals.keys(), owned, today)
    routines = _goal_routines(owned)
    savings = savings_summary(user, objectives, start, end, today)
    return {
        "year": vision.year,
        "quarter": quarter,
        "period_start": start,
        "period_end": end,
        "objectives": [
            {
                "objective": o,
                "expected_pct": expected_pct(o, today),
                "checkpoints": [
                    {
                        "checkpoint": c,
                        "state": state_of(c, today),
                        "goal": goals[c.id],
                        "tasks": tasks.get(goals[c.id].id if goals[c.id] else c.id, NO_TASKS),
                        "routine_lists": (
                            routines.get(goals[c.id].id, 0) if goals[c.id] else c.routine_lists
                        ),
                    }
                    for c in chosen[o.id]
                ],
                "savings": savings.get(o.id),
            }
            for o in objectives
        ],
    }


def goal_of_loaded(checkpoint: Any) -> Any:
    return next(
        (
            goal
            for goal in checkpoint.live_goals
            if goal.horizon == GoalHorizon.QUARTERLY
            and goal.period_start == checkpoint.period_start
        ),
        None,
    )


def task_counts(today: date) -> dict[str, Count]:
    return {
        "total": Count("id"),
        "done": Count("id", filter=Q(done_at__isnull=False)),
        "late": Count("id", filter=Q(done_at__isnull=True, due_date__lt=today)),
    }


def _task_counts(checkpoints: Iterable[Any], goals: list[Any], today: date) -> dict[Any, Any]:
    counts = (
        Task.objects.filter(
            Q(checkpoint__in=list(checkpoints)) | Q(goal__in=goals), deleted_at__isnull=True
        )
        .order_by()
        .values("checkpoint", "goal")
        .annotate(**task_counts(today))
    )
    return {
        row["goal"] or row["checkpoint"]: {k: row[k] for k in ("done", "total", "late")}
        for row in counts
    }


def _goal_routines(goals: list[Any]) -> dict[Any, int]:
    rows = Routine.objects.filter(goal__in=goals, deleted_at__isnull=True).order_by(
        "effective_from"
    )
    return {goal: len(lists) for goal, lists in rows.values_list("goal", "lists")}


def savings_summary(
    user: Any, objectives: list[Objective], start: date, end: date, today: date
) -> dict[Any, dict[str, Any]]:
    plans = SavingsPlan.objects.filter(
        objective__in=objectives,
        deleted_at__isnull=True,
        first_day__lte=end,
        deadline__gte=start,
    ).select_related("objective")
    grouped: dict[Any, list[Figures]] = {}
    for plan, now in with_figures(user, list(plans), today):
        grouped.setdefault(plan.objective_id, []).append(now)
    return {
        objective_id: {
            "plans": len(rows),
            "pending": sum(now.pending for now in rows),
            "balance": sum(now.balance for now in rows),
            "state": min((now.state for now in rows), key=lambda s: STATE_ORDER.index(s)),
        }
        for objective_id, rows in grouped.items()
    }
