from collections.abc import Iterable
from typing import Any

from vision.models import (
    Checkpoint,
    Objective,
    ObjectiveReading,
    ObjectiveReview,
    Vision,
    VisionImage,
)


def _rows(queryset: Any, *names: str) -> list[dict[str, Any]]:
    return list(queryset.values(*names))


def export_visions(user: Any) -> list[dict[str, Any]]:
    return _rows(
        Vision.objects.filter(user=user),
        "id",
        "year",
        "title",
        "phrase",
        "learned",
        "created_at",
    )


def export_objectives(user: Any) -> list[dict[str, Any]]:
    return _rows(
        Objective.objects.live().filter(user=user),
        "id",
        "vision__year",
        "area__key",
        "type",
        "title",
        "why",
        "verification",
        "item_model",
        "resources",
        "first_day",
        "started_on",
        "deadline",
        "priority",
        "unit",
        "currency",
        "direction",
        "start_value",
        "minimum",
        "target",
        "habit",
        "current_value",
        "progress_pct",
        "status",
        "sort_order",
        "achieved_on",
        "drop_note",
        "carried_from",
        "created_at",
    )


def export_readings(user: Any) -> list[dict[str, Any]]:
    readings = ObjectiveReading.objects.filter(user=user, objective__deleted_at__isnull=True)
    return _rows(readings, "id", "objective", "local_date", "value", "note")


def export_checkpoints(user: Any) -> list[dict[str, Any]]:
    return _rows(
        Checkpoint.objects.filter(
            user=user, deleted_at__isnull=True, objective__deleted_at__isnull=True
        ),
        "id",
        "objective",
        "span",
        "period_start",
        "period_end",
        "expected_value",
        "expected_text",
        "done",
        "result",
        "final_value",
        "closed_at",
    )


def export_image_texts(user: Any) -> list[dict[str, Any]]:
    images = VisionImage.objects.filter(user=user, objective__deleted_at__isnull=True)
    return _rows(images, "id", "objective", "title", "description")


def export_images(user: Any) -> Iterable[tuple[str, bytes]]:
    for image in VisionImage.objects.filter(user=user).iterator(chunk_size=5):
        yield f"vision-images/{image.objective_id or 'cover'}-{image.id}.webp", bytes(image.content)


def export_reviews(user: Any) -> list[dict[str, Any]]:
    reviews = ObjectiveReview.objects.filter(user=user, objective__deleted_at__isnull=True)
    return _rows(reviews, "id", "objective", "period_start", "decision", "missing", "note")
