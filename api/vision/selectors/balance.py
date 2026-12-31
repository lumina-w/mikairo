"""The balance of a year (flow 28): what was achieved, what was dropped and what stays open."""

from typing import Any

from core.enums import CheckpointResult, ObjectiveStatus
from core.time import local_today
from vision.models import Objective, Vision
from vision.selectors.overview import areas_of
from vision.selectors.visions import objectives_of
from vision.services.balance import balance_window, is_balance_open
from vision.services.progress import vision_progress


def carried_from(objectives: list[Any]) -> dict[Any, dict[str, Any]]:
    """Where each of these objectives went, by its id."""
    rows = Objective.objects.live().filter(carried_from__in=objectives)
    return {
        source: {"objective": id_, "year": year}
        for source, id_, year in rows.values_list("carried_from", "id", "vision__year")
    }


def vision_balance(vision: Vision) -> dict[str, Any]:
    user = vision.user
    today = local_today(user)
    objectives = list(objectives_of(user).filter(vision=vision))
    carried = carried_from([o.id for o in objectives])
    opens, closes = balance_window(vision.year)
    results = [c.result for o in objectives for c in o.live_checkpoints]  # type: ignore[attr-defined]
    achieved = [o for o in objectives if o.status == ObjectiveStatus.ACHIEVED]
    achieved.sort(key=lambda o: (o.achieved_on or o.deadline, o.created_at))
    return {
        "year": vision.year,
        "opens_on": opens,
        "closes_on": closes,
        "editable": is_balance_open(vision.year, today),
        # Until the year ends its figures still move.
        "final": today.year > vision.year,
        "learned": vision.learned,
        "progress_pct": vision_progress(objectives),
        "checkpoints": {
            "reached": results.count(CheckpointResult.REACHED),
            "missed": results.count(CheckpointResult.MISSED),
        },
        "achieved": [_line(o, carried) for o in achieved],
        "dropped": [_line(o, carried) for o in objectives if o.status == ObjectiveStatus.DROPPED],
        "open": [_line(o, carried) for o in objectives if o.is_open],
        "areas": areas_of(objectives, today),
    }


def _line(objective: Objective, carried: dict[Any, dict[str, Any]]) -> dict[str, Any]:
    images = objective.all_images  # type: ignore[attr-defined]
    return {
        "id": objective.id,
        "title": objective.title,
        "area": objective.area.key,
        "type": objective.type,
        "status": objective.status,
        "progress_pct": objective.progress_pct,
        "deadline": objective.deadline,
        "unit": objective.unit,
        "currency": objective.currency,
        "direction": objective.direction,
        "current_value": objective.current_value,
        "target": objective.target,
        "achieved_on": objective.achieved_on,
        "drop_note": objective.drop_note,
        "image": images[0].id if images else None,
        "carried_to": carried.get(objective.id),
    }
