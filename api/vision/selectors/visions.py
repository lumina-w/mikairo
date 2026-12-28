from typing import Any

from django.db.models import Prefetch, QuerySet

from goals.models import Goal
from habits.models import Habit
from vision.models import Checkpoint, Objective, VisionImage


def images_prefetch() -> Prefetch:
    """Images without their bytes."""
    return Prefetch("images", queryset=VisionImage.objects.defer("content"), to_attr="all_images")


def objectives_with_details(queryset: QuerySet[Objective]) -> QuerySet[Objective]:
    """Objectives with images (never their bytes), checkpoints, goals and habit ids."""
    checkpoints = Prefetch(
        "checkpoints",
        queryset=Checkpoint.objects.filter(deleted_at__isnull=True).prefetch_related(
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
    return queryset.select_related("area", "vision", "user").prefetch_related(
        checkpoints, images_prefetch()
    )


def objectives_of(user: Any) -> QuerySet[Objective]:
    return objectives_with_details(Objective.objects.live().filter(user=user))


def cover_id(vision: Any) -> Any:
    return (
        VisionImage.objects.filter(vision=vision, objective__isnull=True)
        .values_list("id", flat=True)
        .first()
    )
