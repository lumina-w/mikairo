from typing import Any

from django.db.models import (
    Count,
    Exists,
    Func,
    IntegerField,
    OuterRef,
    Prefetch,
    Q,
    QuerySet,
    Subquery,
)
from django.db.models.functions import Coalesce

from goals.models import Goal
from habits.models import Habit
from plans.models import Routine, Task
from vision.models import Checkpoint, Objective, Vision, VisionImage


def years_of(user: Any) -> list[int]:
    """The years the user has a vision for, newest first."""
    return list(Vision.objects.filter(user=user).order_by("-year").values_list("year", flat=True))


def images_prefetch() -> Prefetch:
    """Images without their bytes."""
    return Prefetch("images", queryset=VisionImage.objects.defer("content"), to_attr="all_images")


def _tasks(**extra: Any) -> Count:
    """How many live tasks a checkpoint has of its own; its goal keeps its own."""
    return Count("tasks", filter=Q(tasks__deleted_at__isnull=True, **extra))


def _routine_lists() -> Coalesce:
    """How many lists the typical week of a checkpoint has in its latest version."""
    latest = Routine.objects.filter(checkpoint=OuterRef("pk"), deleted_at__isnull=True).order_by(
        "-effective_from"
    )
    length = Func("lists", function="jsonb_array_length", output_field=IntegerField())
    return Coalesce(Subquery(latest.annotate(n=length).values("n")[:1]), 0)


def _has_tasks(**extra: Any) -> Exists:
    """Whether a checkpoint of the objective, or a goal that comes from one, has a live task."""
    return Exists(
        Task.objects.filter(
            Q(checkpoint__objective=OuterRef("pk")) | Q(goal__checkpoint__objective=OuterRef("pk")),
            deleted_at__isnull=True,
            **extra,
        )
    )


def objectives_with_details(queryset: QuerySet[Objective]) -> QuerySet[Objective]:
    """Objectives with images (never their bytes), checkpoints, goals and habit ids."""
    checkpoints = Prefetch(
        "checkpoints",
        queryset=Checkpoint.objects.filter(deleted_at__isnull=True)
        .annotate(
            tasks_count=_tasks(),
            tasks_done=_tasks(tasks__done_at__isnull=False),
            routine_lists=_routine_lists(),
        )
        .order_by("period_start", "span")  # an aggregate drops the model's own order
        .prefetch_related(
            Prefetch(
                "goals",
                queryset=Goal.objects.live().filter(subgoal_of__isnull=True),
                to_attr="live_goals",
            ),
            Prefetch(
                "habits",
                queryset=Habit.objects.live().only("id", "checkpoint_id"),
                to_attr="live_habits",
            ),
        ),
        to_attr="live_checkpoints",
    )
    return (
        queryset.select_related("area", "vision", "user")
        .annotate(
            savings_count=Count("savings_plans", filter=Q(savings_plans__deleted_at__isnull=True)),
            has_tasks=_has_tasks(),
            has_pending_tasks=_has_tasks(done_at__isnull=True),
        )
        .order_by("sort_order", "created_at")  # an aggregate drops the model's own order
        .prefetch_related(checkpoints, images_prefetch())
    )


def objectives_of(user: Any) -> QuerySet[Objective]:
    return objectives_with_details(Objective.objects.live().filter(user=user))


def cover_id(vision: Any) -> Any:
    return (
        VisionImage.objects.filter(vision=vision, objective__isnull=True)
        .values_list("id", flat=True)
        .first()
    )
