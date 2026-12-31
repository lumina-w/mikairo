"""The balance of a year and carrying what is still open to the next one (flow 28, R32)."""

from datetime import date
from typing import Any

from django.db import transaction
from django.utils.translation import gettext_lazy as _

from core.enums import MetricDirection, ObjectiveType
from core.errors import ApiError, ErrorCode
from core.models import lock_change_seq
from core.time import local_today
from habits.services.rules import Errors
from vision.models import Objective, Vision, VisionImage
from vision.services.progress import refresh_objective
from vision.services.visions import MEASURE_FIELDS, create_objective

COPIED = ("type", "title", "why", "verification", "item_model", "resources", "priority")


def balance_window(year: int) -> tuple[date, date]:
    """The first and the last day to write it and to carry objectives."""
    return date(year, 12, 1), date(year + 1, 3, 31)


def is_balance_open(year: int, today: date) -> bool:
    opens, closes = balance_window(year)
    return opens <= today <= closes


def _ensure_balance_open(vision: Vision) -> None:
    if not is_balance_open(vision.year, local_today(vision.user)):
        opens, closes = balance_window(vision.year)
        raise ApiError(
            409,
            ErrorCode.BALANCE_CLOSED,
            _("The balance of a year is written from 1 December to 31 March."),
            extra={"opens_on": opens.isoformat(), "closes_on": closes.isoformat()},
        )


def write_balance(vision: Vision, learned: str | None) -> Vision:
    _ensure_balance_open(vision)
    vision.learned = (learned or "").strip() or None
    vision.save(update_fields=["learned", "updated_at"])
    return vision


@transaction.atomic
def carry_objective(objective: Objective, data: dict[str, Any]) -> Objective:
    """A new objective to start in the next year, with the definition of this one and the value
    it has today as its start. Its checkpoints, goals, tasks and savings plans stay here."""
    _ensure_balance_open(objective.vision)
    user = objective.user
    lock_change_seq()  # before the row lock (ADR 0013, lock order)
    objective = Objective.objects.select_for_update(of=("self",)).get(id=objective.id)
    if not objective.is_open:
        raise ApiError(
            422, ErrorCode.OBJECTIVE_NOT_ACTIVE, _("Only an open objective can be carried.")
        )
    if objective.carried_to.filter(deleted_at__isnull=True).exists():
        raise ApiError(
            409,
            ErrorCode.OBJECTIVE_ALREADY_CARRIED,
            _("This objective is already in the next year."),
        )
    refresh_objective(objective)
    vision, _created = Vision.objects.get_or_create(user=user, year=objective.vision.year + 1)
    copy = create_objective(
        vision,
        {
            **{name: getattr(objective, name) for name in COPIED},
            **_measure_from(objective, data.get("target")),
            "area": objective.area.key,
            "deadline": data["deadline"],
        },
    )
    copy.carried_from = objective
    copy.save(update_fields=["carried_from", "updated_at"])
    VisionImage.objects.bulk_create(
        VisionImage(
            user=user,
            vision=vision,
            objective=copy,
            content=image.content,
            title=image.title,
            description=image.description,
        )
        for image in objective.images.all()
    )
    return copy


def _measure_from(objective: Objective, target: int | None) -> dict[str, Any]:
    """The measure of the next year: from the value of today to the target the user confirms."""
    if not objective.is_measured:
        return {"target": target}  # an achievement refuses one
    errors = Errors()
    start = objective.current_value or 0
    up = objective.direction != MetricDirection.DOWN
    if target is None:
        errors.add("target", "required", _("This field is required."))
    elif (target <= start) if up else (target >= start):
        errors.add("target", "out_of_order", _("Choose a target beyond the value of today."))
    errors.raise_if_any()
    measure = {name: getattr(objective, name) for name in MEASURE_FIELDS if name != "habit"}
    habit = objective.habit
    measure["habit"] = habit.id if habit is not None and habit.deleted_at is None else None
    minimum = objective.minimum
    kept = (
        objective.type != ObjectiveType.MATERIAL
        and minimum is not None
        and target is not None
        and (start < minimum <= target if up else start > minimum >= target)
    )
    # The old minimum may be behind already, or past the new target.
    return {
        **measure,
        "start_value": start,
        "minimum": minimum if kept else target,
        "target": target,
    }
