from datetime import date, datetime, timedelta
from typing import Any

from django.db.models import Q

from core.enums import OPEN_OBJECTIVE, CheckpointResult, GoalStatus
from core.time import local_midnight
from plans.models import Task


def _running(today: date) -> Q:
    """Tasks of an open checkpoint of an active objective, or of an active goal."""
    return Q(
        checkpoint__deleted_at__isnull=True,
        checkpoint__result=CheckpointResult.PENDING,
        checkpoint__period_end__gte=today,
        checkpoint__objective__deleted_at__isnull=True,
        checkpoint__objective__status__in=OPEN_OBJECTIVE,
    ) | Q(goal__deleted_at__isnull=True, goal__status=GoalStatus.ACTIVE)


def tasks_of_day(user: Any, day: date, today: date) -> list[dict[str, Any]]:
    """What Today shows: the tasks of the day and, for today, the late ones and
    those done today after their date (flow 22, steps 5 and 6)."""
    wanted = Q(due_date=day)
    if day == today:
        start = local_midnight(user, today)
        end = local_midnight(user, today + timedelta(days=1))
        wanted |= Q(due_date__lt=today) & (
            Q(done_at__isnull=True) | Q(done_at__gte=start, done_at__lt=end)
        )
    rows = (
        Task.objects.filter(wanted, _running(today), user=user, deleted_at__isnull=True)
        .select_related("checkpoint__objective__area", "goal__area")
        .order_by("due_date", "position", "created_at")
    )
    return [_line(task, today) for task in rows]


def undated_tasks(user: Any, day: date, today: date) -> list[dict[str, Any]]:
    """The tasks without a date of the periods that already started, and the ones done
    today (flow 27). Only today."""
    if day != today:
        return []
    done_today = Q(
        done_at__gte=local_midnight(user, today),
        done_at__lt=local_midnight(user, today + timedelta(days=1)),
    )
    started = Q(checkpoint__period_start__lte=today) | Q(goal__period_start__lte=today)
    rows = (
        Task.objects.filter(
            Q(done_at__isnull=True) | done_today,
            _running(today),
            started,
            user=user,
            deleted_at__isnull=True,
            due_date__isnull=True,
        )
        .select_related("checkpoint__objective__area", "goal__area")
        .order_by("checkpoint", "goal", "position", "created_at")
    )
    return [_line(task, today) for task in rows]


def is_late(due_date: date | None, done_at: datetime | None, today: date) -> bool:
    return due_date is not None and done_at is None and due_date < today


def _line(task: Task, today: date) -> dict[str, Any]:
    owner: Any = task.goal or task.checkpoint.objective  # type: ignore[union-attr]
    return {
        "id": task.id,
        "title": task.title,
        "description": task.description,
        "due_date": task.due_date,
        "done_at": task.done_at,
        "late": is_late(task.due_date, task.done_at, today),
        "goal": task.goal_id,
        "checkpoint": task.checkpoint_id,
        "objective": None if task.goal else owner.id,
        "owner_title": owner.title,
        "area": owner.area.key,
    }
