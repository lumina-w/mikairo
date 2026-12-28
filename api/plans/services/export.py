from typing import Any

from plans.models import Task, TaskStage


def _rows(model: Any, user: Any, *names: str) -> list[dict[str, Any]]:
    return list(
        model.objects.filter(user=user, deleted_at__isnull=True)
        .order_by("checkpoint_id", "goal_id", "position", "created_at")
        .values("id", "checkpoint", "goal", "title", "position", *names)
    )


def export_task_stages(user: Any) -> list[dict[str, Any]]:
    return _rows(TaskStage, user)


def export_tasks(user: Any) -> list[dict[str, Any]]:
    return _rows(Task, user, "stage", "due_date", "done_at", "created_at")
