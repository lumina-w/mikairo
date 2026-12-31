"""How an objective goes with what is recorded in the other modules, and the values that
Today asks for (flow 27)."""

from datetime import date, datetime
from typing import Any

from django.db.models import Count, OuterRef, Q, Subquery

from core.enums import OPEN_OBJECTIVE, ObjectiveType
from core.time import local_today
from goals.models import Goal
from habits.models import Habit
from plans.models import SavingsMovement, SavingsPlan, Task
from tracking.models import HabitLog, PeriodResult
from vision.models import Objective, ObjectiveReading
from vision.selectors.projection import projection_of

RECORD_KINDS = ["habit", "value", "savings", "task"]


def objective_progress_detail(objective: Objective) -> dict[str, Any]:
    from vision.selectors.balance import carried_from
    from vision.selectors.plan import savings_summary, task_counts

    user = objective.user
    today = local_today(user)
    goals = list(
        Goal.objects.live()
        .filter(checkpoint__objective=objective, subgoal_of__isnull=True)
        .order_by("period_start", "created_at")
    )
    habits = _habits(objective)
    tasks = _tasks(objective)
    return {
        "habits": _habit_lines(habits, objective),
        "goals": goals,
        "tasks": tasks.aggregate(**task_counts(today)),
        "savings": savings_summary(user, [objective], today, today, today).get(objective.id),
        "last": _last_record(objective, habits, tasks),
        "projection": projection_of(objective, today),
        "carried_to": carried_from([objective.id]).get(objective.id),
    }


def _habits(objective: Objective) -> list[Habit]:
    """The ones of its checkpoints, of the goals that come from them and the one that counts it."""
    return list(
        Habit.objects.live()
        .filter(
            Q(checkpoint__objective=objective)
            | Q(goal__checkpoint__objective=objective)
            | Q(goal__subgoal_of__checkpoint__objective=objective)
            | Q(id=objective.habit_id),
            user=objective.user,
        )
        .distinct()
        .order_by("created_at")
    )


def _habit_lines(habits: list[Habit], objective: Objective) -> list[dict[str, Any]]:
    counts = {
        row["habit"]: row
        for row in PeriodResult.objects.filter(
            habit__in=habits,
            is_primary=True,
            period_end__gte=objective.first_day,
            period_start__lte=objective.deadline,
        )
        .order_by()
        .values("habit")
        .annotate(due=Count("id"), met=Count("id", filter=Q(met_minimum=True)))
    }
    return [
        {
            "id": habit.id,
            "title": habit.title,
            "due": counts.get(habit.id, {}).get("due", 0),
            "met": counts.get(habit.id, {}).get("met", 0),
            "current_streak": habit.current_streak,
        }
        for habit in habits
    ]


def _tasks(objective: Objective) -> Any:
    return Task.objects.filter(
        Q(checkpoint__objective=objective, checkpoint__deleted_at__isnull=True)
        | Q(goal__checkpoint__objective=objective, goal__deleted_at__isnull=True),
        deleted_at__isnull=True,
    )


def _last_record(objective: Objective, habits: list[Habit], tasks: Any) -> dict[str, Any] | None:
    found: list[tuple[date, datetime, dict[str, Any]]] = []

    def add(kind: str, title: str, day: date, at: datetime, *measure: Any) -> None:
        value, unit, currency = measure or (None, None, None)
        line = {"kind": kind, "title": title, "local_date": day}
        found.append((day, at, {**line, "value": value, "unit": unit, "currency": currency}))

    log = (
        HabitLog.objects.live()
        .filter(habit__in=habits)
        .select_related("habit")
        .order_by("-local_date", "-created_at")
        .first()
    )
    if log is not None:
        habit = log.habit
        add(
            "habit",
            habit.title,
            log.local_date,
            log.created_at,
            log.value,
            habit.unit,
            habit.currency,
        )
    reading = objective.readings.order_by("-local_date").first()
    if reading is not None:
        measure = (reading.value, objective.unit, objective.currency)
        add("value", objective.title, reading.local_date, reading.updated_at, *measure)
    movement = (
        SavingsMovement.objects.filter(
            plan__objective=objective, plan__deleted_at__isnull=True, amount__gt=0
        )
        .select_related("plan")
        .order_by("-local_date", "-created_at")
        .first()
    )
    if movement is not None:
        measure = (movement.amount, objective.unit, objective.currency)
        add("savings", movement.plan.name, movement.local_date, movement.created_at, *measure)
    task = tasks.filter(done_at__isnull=False).order_by("-done_at").first()
    if task is not None:
        add("task", task.title, local_today(objective.user, task.done_at), task.done_at)
    return max(found, key=lambda item: item[:2])[2] if found else None


def measures_of_day(user: Any, day: date, today: date) -> list[dict[str, Any]]:
    """The open objectives whose value the user writes: no habit and no savings plan count
    them. Only today."""
    if day != today:
        return []
    latest = ObjectiveReading.objects.filter(
        objective=OuterRef("pk"), local_date__lte=today
    ).order_by("-local_date")
    rows = (
        Objective.objects.live()
        .filter(
            user=user,
            status__in=OPEN_OBJECTIVE,
            habit__isnull=True,
            first_day__lte=today,
            deadline__gte=today,
        )
        .exclude(type=ObjectiveType.ACHIEVEMENT)
        .exclude(
            id__in=SavingsPlan.objects.filter(user=user, deleted_at__isnull=True).values(
                "objective"
            )
        )
        .annotate(
            last_value=Subquery(latest.values("value")[:1]),
            last_date=Subquery(latest.values("local_date")[:1]),
        )
        .select_related("area")
        .order_by("created_at")
    )
    return [
        {
            "objective": row.id,
            "title": row.title,
            "area": row.area.key,
            "unit": row.unit,
            "currency": row.currency,
            "target": row.target,
            "first_day": row.first_day,
            "value": row.start_value if row.last_value is None else row.last_value,  # type: ignore[attr-defined]
            "last_date": row.last_date,  # type: ignore[attr-defined]
        }
        for row in rows
    ]
