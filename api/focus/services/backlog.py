"""Backlogs of calendar habits (flow 15).

Every change locks the habit's row after the change_seq lock (ADR 0013), so
two edits of one backlog never interleave their positions, and refreshes the
plan progress metrics that read the habit (decision 5).
"""

from typing import Any

from django.db import transaction
from django.db.models import Max
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.enums import LinkType
from core.errors import ApiError, ErrorCode
from core.models import lock_change_seq
from focus.models import BacklogItem, BacklogStage
from habits.models import Habit
from habits.services.rules import Errors
from tracking.services.logs import ensure_open, habit_of, not_found

MAX_STAGES = 30
MAX_ITEMS = 300


def _calendar(habit: Habit) -> Habit:
    if habit.link_type != LinkType.CALENDAR:
        raise ApiError(
            422,
            ErrorCode.BACKLOG_NEEDS_CALENDAR_HABIT,
            _("Only calendar habits have a backlog."),
        )
    return habit


def backlog_habit(user: Any, habit_id: Any) -> Habit:
    """The habit whose backlog is read: live, the user's own and a calendar habit."""
    return _calendar(habit_of(user, habit_id))


def _editable(user: Any, habit_id: Any) -> Habit:
    """Lock and return the habit whose backlog changes; archived ones are read-only."""
    lock_change_seq()
    habit = _calendar(habit_of(user, habit_id, lock=True))
    ensure_open(habit)
    return habit


def stages_of(habit: Habit) -> Any:
    return BacklogStage.objects.filter(habit=habit, deleted_at__isnull=True).order_by(
        "position", "created_at"
    )


def items_of(habit: Habit) -> Any:
    return BacklogItem.objects.filter(habit=habit, deleted_at__isnull=True).order_by(
        "position", "created_at"
    )


def backlog(habit: Habit) -> dict[str, Any]:
    return {"habit": habit.id, "stages": list(stages_of(habit)), "items": list(items_of(habit))}


def stage_for(user: Any, stage_id: Any) -> BacklogStage:
    stage = BacklogStage.objects.filter(
        user=user, id=stage_id, deleted_at__isnull=True, habit__deleted_at__isnull=True
    ).first()
    if stage is None:
        raise not_found()
    return stage


def item_for(user: Any, item_id: Any) -> BacklogItem:
    item = BacklogItem.objects.filter(
        user=user, id=item_id, deleted_at__isnull=True, habit__deleted_at__isnull=True
    ).first()
    if item is None:
        raise not_found()
    return item


def _limit(count: int, limit: int) -> None:
    if count >= limit:
        raise ApiError(
            422,
            ErrorCode.BACKLOG_LIMIT_REACHED,
            _("This backlog is full."),
            extra={"limit": limit},
        )


def _clean(title: str) -> str:
    return " ".join(title.split())


def _title(errors: Errors, title: str) -> str:
    cleaned = _clean(title)
    if not cleaned:
        errors.add("title", "blank", _("Enter a title."))
    return cleaned


def _stage_of(habit: Habit, stage_id: Any, errors: Errors) -> BacklogStage | None:
    if stage_id is None:
        return None
    stage = stages_of(habit).filter(id=stage_id).first()
    if stage is None:
        errors.add("stage", "not_in_backlog", _("Choose a stage of this habit."))
    return stage


def _next_position(habit: Habit, stage: BacklogStage | None) -> int:
    top = items_of(habit).filter(stage=stage).aggregate(top=Max("position"))["top"]
    return 0 if top is None else top + 1


def _changed(habit: Habit) -> dict[str, Any]:
    from goals.services.progress import refresh_for_backlog

    refresh_for_backlog(habit)
    return backlog(habit)


@transaction.atomic
def add_stage(user: Any, habit_id: Any, data: dict[str, Any]) -> dict[str, Any]:
    habit = _editable(user, habit_id)
    errors = Errors()
    title = _title(errors, data["title"])
    errors.raise_if_any()
    stages = stages_of(habit)
    _limit(stages.count(), MAX_STAGES)
    top = stages.aggregate(top=Max("position"))["top"]
    BacklogStage.objects.create(
        user=user, habit=habit, title=title, position=0 if top is None else top + 1
    )
    return backlog(habit)


@transaction.atomic
def rename_stage(user: Any, stage_id: Any, data: dict[str, Any]) -> dict[str, Any]:
    habit = _editable(user, stage_for(user, stage_id).habit_id)
    stage = stage_for(user, stage_id)
    errors = Errors()
    title = _title(errors, data["title"])
    errors.raise_if_any()
    if stage.title != title:
        stage.title = title
        stage.save(update_fields=["title", "updated_at"])
    return backlog(habit)


@transaction.atomic
def delete_stage(user: Any, stage_id: Any) -> dict[str, Any]:
    """Its items move to the end of the items without a stage (decision 3)."""
    habit = _editable(user, stage_for(user, stage_id).habit_id)
    stage = stage_for(user, stage_id)
    position = _next_position(habit, None)
    for item in items_of(habit).filter(stage=stage):
        item.stage, item.position = None, position
        item.save(update_fields=["stage", "position", "updated_at"])
        position += 1
    stage.deleted_at = timezone.now()
    stage.save(update_fields=["deleted_at", "updated_at"])
    return backlog(habit)


@transaction.atomic
def add_item(user: Any, habit_id: Any, data: dict[str, Any]) -> dict[str, Any]:
    habit = _editable(user, habit_id)
    errors = Errors()
    title = _title(errors, data["title"])
    stage = _stage_of(habit, data.get("stage"), errors)
    errors.raise_if_any()
    _limit(items_of(habit).count(), MAX_ITEMS)
    item = BacklogItem.objects.create(
        user=user,
        habit=habit,
        stage=stage,
        title=title,
        position=_next_position(habit, stage),
    )
    if data.get("session") is not None:
        from focus.services.plans import add_new_item

        add_new_item(user, item, data["session"])
    return _changed(habit)


@transaction.atomic
def update_item(user: Any, item_id: Any, data: dict[str, Any]) -> dict[str, Any]:
    """`stage` moves the item to the end of that stage; `done` sets or clears `done_at`."""
    habit = _editable(user, item_for(user, item_id).habit_id)
    item = item_for(user, item_id)
    errors = Errors()
    fields: list[str] = []
    if "title" in data:
        title = _title(errors, data["title"])
        if title != item.title:
            item.title = title
            fields.append("title")
    if "stage" in data:
        stage = _stage_of(habit, data["stage"], errors)
        if not errors.items and (stage.id if stage else None) != item.stage_id:
            item.stage, item.position = stage, _next_position(habit, stage)
            fields += ["stage", "position"]
    errors.raise_if_any()
    if "done" in data and data["done"] != (item.done_at is not None):
        item.done_at = timezone.now() if data["done"] else None
        item.done_session = None
        fields += ["done_at", "done_session"]
    if fields:
        item.save(update_fields=[*fields, "updated_at"])
    return _changed(habit) if "done_at" in fields else backlog(habit)


@transaction.atomic
def delete_item(user: Any, item_id: Any) -> dict[str, Any]:
    """A soft delete: past session plans keep the item (decision 4)."""
    habit = _editable(user, item_for(user, item_id).habit_id)
    item = item_for(user, item_id)
    item.deleted_at = timezone.now()
    item.save(update_fields=["deleted_at", "updated_at"])
    return _changed(habit)


def _same_ids(errors: Errors, field: str, sent: list[Any], live: set[Any]) -> bool:
    if len(sent) != len(set(sent)) or set(sent) != live:
        errors.add(field, "not_whole_backlog", _("Send every id of the backlog once."))
        return False
    return True


@transaction.atomic
def reorder(user: Any, habit_id: Any, data: dict[str, Any]) -> dict[str, Any]:
    """The whole order in one call (decision 6): every live stage and item once."""
    habit = _editable(user, habit_id)
    stages = {s.id: s for s in stages_of(habit)}
    items = {i.id: i for i in items_of(habit)}
    errors = Errors()
    stage_ids = list(data["stages"])
    rows = list(data["items"])
    _same_ids(errors, "stages", stage_ids, set(stages))
    whole = _same_ids(errors, "items", [r["id"] for r in rows], set(items))
    if whole and any(r["stage"] is not None and r["stage"] not in stages for r in rows):
        errors.add("items", "not_in_backlog", _("Choose a stage of this habit."))
    errors.raise_if_any()
    for position, stage_id in enumerate(stage_ids):
        stage = stages[stage_id]
        if stage.position != position:
            stage.position = position
            stage.save(update_fields=["position", "updated_at"])
    for position, row in enumerate(rows):
        item = items[row["id"]]
        stage_id = row["stage"]
        if (item.position, item.stage_id) != (position, stage_id):
            item.position, item.stage_id = position, stage_id
            item.save(update_fields=["position", "stage", "updated_at"])
    return backlog(habit)


def export_backlog_stages(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(s.id),
            "habit": str(s.habit_id),
            "title": s.title,
            "position": s.position,
        }
        for s in BacklogStage.objects.filter(
            user=user, deleted_at__isnull=True, habit__deleted_at__isnull=True
        ).order_by("habit_id", "position", "created_at")
    ]


def export_backlog_items(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(i.id),
            "habit": str(i.habit_id),
            "stage": str(i.stage_id) if i.stage_id else None,
            "title": i.title,
            "position": i.position,
            "done_at": i.done_at.isoformat() if i.done_at else None,
            "created_at": i.created_at.isoformat(),
        }
        for i in BacklogItem.objects.filter(
            user=user, deleted_at__isnull=True, habit__deleted_at__isnull=True
        ).order_by("habit_id", "position", "created_at")
    ]
