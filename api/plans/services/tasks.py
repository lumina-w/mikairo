"""The task list of a checkpoint or a goal (flow 22, R35).

Every change locks the owner's row after the change_seq lock (ADR 0013), so two
edits of one list never interleave their positions, and refreshes what reads the
tasks: the objective of an achievement and the goal's task metric.
"""

from datetime import date, datetime
from typing import Any

from django.db import transaction
from django.db.models import Max, QuerySet
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.errors import ApiError, ErrorCode
from core.time import local_date_of
from habits.services.rules import Errors
from plans.models import Task, TaskStage
from plans.services.owners import (
    Kind,
    Owner,
    current_owner,
    editable_owner,
    ensure_unlocked,
    is_editable,
    owner_for,
    owner_of,
    tasks_closed,
)

MAX_STAGES = 10
MAX_TASKS = 100


def _live(model: Any, owner: Owner) -> Any:
    return model.objects.filter(**{owner.kind: owner.row}, deleted_at__isnull=True)


def tasks_of(owner: Owner) -> QuerySet[Task]:
    return _live(Task, owner).order_by("position", "created_at")


def stages_of(owner: Owner) -> QuerySet[TaskStage]:
    return _live(TaskStage, owner).order_by("position", "created_at")


def task_list(owner: Owner) -> dict[str, Any]:
    return {
        "checkpoint": owner.row.id if owner.kind == "checkpoint" else None,
        "goal": owner.row.id if owner.kind == "goal" else None,
        "editable": is_editable(owner),
        "first_day": owner.first_day,
        "last_day": owner.last_day,
        "stages": list(stages_of(owner)),
        "tasks": list(tasks_of(owner)),
    }


def list_for(user: Any, kind: Kind, owner_id: Any) -> dict[str, Any]:
    return task_list(owner_for(user, kind, owner_id))


def _row_for(model: Any, user: Any, row_id: Any) -> Any:
    row = (
        model.objects.filter(user=user, id=row_id, deleted_at__isnull=True)
        .select_related("checkpoint__objective", "checkpoint__user", "goal__user")
        .first()
    )
    if row is None:
        raise ApiError(404, ErrorCode.NOT_FOUND, _("Not found."))
    return row


def task_for(user: Any, task_id: Any) -> Task:
    return _row_for(Task, user, task_id)


def stage_for(user: Any, stage_id: Any) -> TaskStage:
    return _row_for(TaskStage, user, stage_id)


def _editable_owner_of(user: Any, row: Task | TaskStage, ticking: bool = False) -> Owner:
    owner = owner_of(row)
    return editable_owner(user, owner.kind, owner.row.id, ticking)


def _limit(count: int, limit: int) -> None:
    if count > limit:
        raise ApiError(
            422, ErrorCode.TASK_LIMIT_REACHED, _("This list is full."), extra={"limit": limit}
        )


def _title(errors: Errors, title: str) -> str:
    cleaned = " ".join(title.split())
    if not cleaned:
        errors.add("title", "blank", _("Enter a title."))
    return cleaned


def _description(data: dict[str, Any]) -> str | None:
    return (data.get("description") or "").strip() or None


def _stage(owner: Owner, stage_id: Any, errors: Errors) -> TaskStage | None:
    if stage_id is None:
        return None
    stage = stages_of(owner).filter(id=stage_id).first()
    if stage is None:
        errors.add("stage", "not_in_list", _("Choose a section of this list."))
    return stage


def _check_date(owner: Owner, day: date | None, errors: Errors) -> None:
    if day is not None and not owner.first_day <= day <= owner.last_day:
        errors.add("due_date", "outside_period", _("Choose a day of its period."))


def _next(rows: Any) -> int:
    top = rows.aggregate(top=Max("position"))["top"]
    return 0 if top is None else top + 1


def _changed(owner: Owner) -> dict[str, Any]:
    refresh(owner)
    return task_list(owner)


def refresh(owner: Owner) -> None:
    """What reads the tasks follows them: the goal's metric and an achievement."""
    from goals.services.progress import refresh_for_tasks
    from vision.services.progress import refresh_for_tasks as refresh_objective_of

    if owner.kind == "goal":
        refresh_for_tasks(owner.row)
        checkpoint = owner.row.checkpoint
    else:
        checkpoint = owner.row
    if checkpoint is not None:
        refresh_objective_of(checkpoint)


# --------------------------------------------------------------------- changes


@transaction.atomic
def add_stage(user: Any, kind: Kind, owner_id: Any, data: dict[str, Any]) -> dict[str, Any]:
    owner = editable_owner(user, kind, owner_id)
    errors = Errors()
    title = _title(errors, data["title"])
    errors.raise_if_any()
    stages = stages_of(owner)
    _limit(stages.count() + 1, MAX_STAGES)
    TaskStage.objects.create(user=user, title=title, position=_next(stages), **owner.link)
    return task_list(owner)


@transaction.atomic
def rename_stage(user: Any, stage_id: Any, data: dict[str, Any]) -> dict[str, Any]:
    owner = _editable_owner_of(user, stage_for(user, stage_id))
    stage = stage_for(user, stage_id)
    errors = Errors()
    stage.title = _title(errors, data["title"])
    errors.raise_if_any()
    stage.save(update_fields=["title", "updated_at"])
    return task_list(owner)


@transaction.atomic
def delete_stage(user: Any, stage_id: Any) -> dict[str, Any]:
    """Its tasks move to the end of the ones without a section."""
    owner = _editable_owner_of(user, stage_for(user, stage_id))
    stage = stage_for(user, stage_id)
    position = _next(tasks_of(owner).filter(stage=None))
    for offset, task in enumerate(tasks_of(owner).filter(stage=stage)):
        task.stage, task.position = None, position + offset
        task.save(update_fields=["stage", "position", "updated_at"])
    _delete(stage)
    return task_list(owner)


@transaction.atomic
def add_task(user: Any, kind: Kind, owner_id: Any, data: dict[str, Any]) -> dict[str, Any]:
    owner = editable_owner(user, kind, owner_id)
    errors = Errors()
    title = _title(errors, data["title"])
    stage = _stage(owner, data.get("stage"), errors)
    _check_date(owner, data.get("due_date"), errors)
    errors.raise_if_any()
    tasks = tasks_of(owner)
    _limit(tasks.count() + 1, MAX_TASKS)
    Task.objects.create(
        user=user,
        title=title,
        description=_description(data),
        stage=stage,
        due_date=data.get("due_date"),
        position=_next(tasks.filter(stage=stage)),
        **owner.link,
    )
    return _changed(owner)


def _tick(task: Task, done: bool, at: datetime) -> list[str]:
    task.done_at, task.ticked_at = (at if done else None), at
    return ["done_at", "ticked_at"]


@transaction.atomic
def update_task(user: Any, task_id: Any, data: dict[str, Any]) -> dict[str, Any]:
    """`stage` moves it to the end of that section; `done` sets or clears `done_at`."""
    ticking = data.keys() <= {"done"}
    owner = _editable_owner_of(user, task_for(user, task_id), ticking)
    task = task_for(user, task_id)
    errors = Errors()
    fields: list[str] = []
    if "title" in data:
        task.title = _title(errors, data["title"])
        fields.append("title")
    if "description" in data:
        task.description = _description(data)
        fields.append("description")
    if "stage" in data:
        stage = _stage(owner, data["stage"], errors)
        if (stage.id if stage else None) != task.stage_id:
            task.stage, task.position = stage, _next(tasks_of(owner).filter(stage=stage))
            fields += ["stage", "position"]
    if "due_date" in data and data["due_date"] != task.due_date:
        _check_date(owner, data["due_date"], errors)
        task.due_date = data["due_date"]
        fields.append("due_date")
    errors.raise_if_any()
    ticked = "done" in data and data["done"] != (task.done_at is not None)
    if ticked:
        fields += _tick(task, data["done"], timezone.now())
    if fields:
        task.save(update_fields=[*fields, "updated_at"])
    return _changed(owner) if ticked else task_list(owner)


@transaction.atomic
def delete_task(user: Any, task_id: Any) -> dict[str, Any]:
    owner = _editable_owner_of(user, task_for(user, task_id))
    _delete(task_for(user, task_id))
    return _changed(owner)


def _delete(row: Task | TaskStage) -> None:
    row.deleted_at = timezone.now()
    row.save(update_fields=["deleted_at", "updated_at"])


def _whole(errors: Errors, field: str, sent: list[Any], live: set[Any]) -> bool:
    if len(sent) != len(set(sent)) or set(sent) != live:
        errors.add(field, "not_whole_list", _("Send every id of the list once."))
        return False
    return True


@transaction.atomic
def reorder(user: Any, kind: Kind, owner_id: Any, data: dict[str, Any]) -> dict[str, Any]:
    """The whole order in one call: every live section and task once."""
    owner = editable_owner(user, kind, owner_id)
    stages = {s.id: s for s in stages_of(owner)}
    tasks = {t.id: t for t in tasks_of(owner)}
    rows = data["tasks"]
    errors = Errors()
    _whole(errors, "stages", data["stages"], set(stages))
    if _whole(errors, "tasks", [r["id"] for r in rows], set(tasks)) and any(
        r["stage"] is not None and r["stage"] not in stages for r in rows
    ):
        errors.add("tasks", "not_in_list", _("Choose a section of this list."))
    errors.raise_if_any()
    for position, stage_id in enumerate(data["stages"]):
        stage = stages[stage_id]
        if stage.position != position:
            stage.position = position
            stage.save(update_fields=["position", "updated_at"])
    for position, row in enumerate(rows):
        task = tasks[row["id"]]
        if (task.position, task.stage_id) != (position, row["stage"]):
            task.position, task.stage_id = position, row["stage"]
            task.save(update_fields=["position", "stage", "updated_at"])
    return task_list(owner)


# ----------------------------------------------------------------- moving lists


def adopt(source: Owner, target: Owner) -> None:
    """The whole list changes owner: a checkpoint becomes the goal of its quarter,
    or that goal is deleted before it starts and gives it back (R34)."""
    for model in (TaskStage, Task):
        for row in _live(model, source):
            row.checkpoint, row.goal = target.link["checkpoint"], target.link["goal"]
            row.save(update_fields=["checkpoint", "goal", "updated_at"])
    refresh(target)


def carry_over(tasks: list[Task], target: Owner) -> None:
    """Pending tasks go to the end of another list, without their date and under a
    section of the same name, made when the list has none and there is room."""
    existing = {s.title: s for s in stages_of(target)}
    sources = {owner.row.id: owner for owner in map(owner_of, tasks)}
    for task in tasks:
        stage = existing.get(task.stage.title) if task.stage else None
        if stage is None and task.stage and len(existing) < MAX_STAGES:
            stage = TaskStage.objects.create(
                user=task.user,
                title=task.stage.title,
                position=_next(stages_of(target)),
                **target.link,
            )
            existing[stage.title] = stage
        task.stage, task.due_date = stage, None
        task.position = _next(tasks_of(target).filter(stage=stage))
        task.checkpoint, task.goal = target.link["checkpoint"], target.link["goal"]
        task.save(
            update_fields=["stage", "due_date", "position", "checkpoint", "goal", "updated_at"]
        )
    for owner in [*sources.values(), target]:
        refresh(owner)


@transaction.atomic
def move_tasks(user: Any, checkpoint_id: Any, task_ids: list[Any]) -> dict[str, Any]:
    """Pending tasks of the same objective move to a checkpoint, or to its goal
    once it became one (decision 4)."""
    target = current_owner(user, checkpoint_id)
    target = editable_owner(user, target.kind, target.row.id)
    objective_id = owner_for(user, "checkpoint", checkpoint_id).row.objective_id
    tasks = [
        t
        for t in Task.objects.filter(
            user=user, id__in=task_ids, deleted_at__isnull=True, done_at__isnull=True
        )
        .select_related("stage", "checkpoint__objective", "goal__checkpoint", "user")
        .order_by("position", "created_at")
        if objective_id == _objective_of(t) and owner_of(t).row.id != target.row.id
    ]
    if len(tasks) != len(set(task_ids)):
        errors = Errors()
        errors.add("tasks", "not_movable", _("Choose pending tasks of the same objective."))
        errors.raise_if_any()
    _limit(tasks_of(target).count() + len(tasks), MAX_TASKS)
    carry_over(tasks, target)
    return task_list(target)


def _objective_of(task: Task) -> Any:
    checkpoint = task.checkpoint or (task.goal.checkpoint if task.goal else None)
    return checkpoint.objective_id if checkpoint is not None else None


def carry_pending(source: Owner, target: Owner) -> None:
    """Rescheduling a failed goal takes its pending tasks to the new one."""
    carry_over(list(tasks_of(source).filter(done_at__isnull=True).select_related("stage")), target)


def delete_list(owner: Owner) -> None:
    for model in (TaskStage, Task):
        for row in _live(model, owner):
            _delete(row)


# ------------------------------------------------------------------------ sync


def push_tick(user: Any, values: dict[str, Any], ticked_at: datetime) -> tuple[Task, str]:
    """A tick made on a device (R30): the latest one wins. One made before the list
    closed is accepted even when it arrives later."""
    task = task_for(user, values["id"])
    if task.ticked_at is not None and ticked_at <= task.ticked_at:
        return task, "duplicate" if ticked_at == task.ticked_at else "conflict"
    owner = owner_of(task)
    closed_at = owner.closed_at
    if closed_at is not None and ticked_at >= closed_at:
        raise tasks_closed()
    ensure_unlocked(owner, local_date_of(user, ticked_at))
    if values["done"] != (task.done_at is not None):
        fields = _tick(task, values["done"], ticked_at)
        task.save(update_fields=[*fields, "updated_at"])
        refresh(owner)
    return task, "applied"
