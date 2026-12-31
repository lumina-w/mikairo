from typing import Any

from plans.models import (
    Routine,
    RoutineMark,
    SavingsMovement,
    SavingsPlan,
    Task,
    TaskStage,
)


def _rows(model: Any, user: Any, *names: str) -> list[dict[str, Any]]:
    return list(
        model.objects.filter(user=user, deleted_at__isnull=True)
        .order_by("checkpoint_id", "goal_id", "position", "created_at")
        .values("id", "checkpoint", "goal", "title", "position", *names)
    )


def export_task_stages(user: Any) -> list[dict[str, Any]]:
    return _rows(TaskStage, user)


def export_tasks(user: Any) -> list[dict[str, Any]]:
    return _rows(Task, user, "stage", "description", "due_date", "done_at", "created_at")


def export_routines(user: Any) -> list[dict[str, Any]]:
    rows: Any = (
        Routine.objects.filter(user=user, deleted_at__isnull=True)
        .order_by("checkpoint_id", "goal_id", "effective_from")
        .values("id", "checkpoint", "goal", "effective_from", "lists")
    )
    return list(rows)


def export_routine_marks(user: Any) -> list[dict[str, Any]]:
    rows: Any = (
        RoutineMark.objects.filter(user=user, routine__deleted_at__isnull=True)
        .order_by("local_date", "item")
        .values("routine", "item", "local_date", "done")
    )
    return list(rows)


def export_savings_plans(user: Any) -> list[dict[str, Any]]:
    rows: Any = (
        SavingsPlan.objects.filter(user=user, deleted_at__isnull=True)
        .order_by("objective_id", "created_at")
        .values(
            "id",
            "objective",
            "name",
            "objective__currency",
            "total",
            "starting_amount",
            "first_day",
            "deadline",
            "frequency",
            "day",
        )
    )
    return [{**row, "currency": row.pop("objective__currency")} for row in rows]


def export_savings_movements(user: Any) -> list[dict[str, Any]]:
    rows: Any = (
        SavingsMovement.objects.filter(user=user, plan__deleted_at__isnull=True)
        .order_by("plan_id", "local_date", "created_at")
        .values("id", "plan", "local_date", "amount", "note")
    )
    return list(rows)
