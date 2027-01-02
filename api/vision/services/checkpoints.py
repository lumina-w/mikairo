"""Checkpoints of an objective: create, edit, plan and close (R33, R34)."""

from datetime import date, datetime, timedelta
from typing import Any

from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.enums import (
    DEFAULT_HORIZON_DAYS,
    OPEN_OBJECTIVE,
    CheckpointResult,
    CheckpointSpan,
    GoalHorizon,
    GoalStatus,
    LinkType,
    NotificationType,
    ObjectiveStatus,
)
from core.errors import ApiError, ErrorCode
from core.models import lock_change_seq
from core.time import local_today
from habits.services.rules import Errors
from vision.models import Checkpoint, Objective, Vision
from vision.services.periods import REQUIRED_SPANS, opens_on, span_bounds
from vision.services.progress import reached, value_on


def live_checkpoints(objective: Objective) -> Any:
    return objective.checkpoints.filter(deleted_at__isnull=True)


def checkpoint_for(user: Any, checkpoint_id: Any) -> Checkpoint:
    checkpoint = (
        Checkpoint.objects.filter(
            user=user,
            id=checkpoint_id,
            deleted_at__isnull=True,
            objective__deleted_at__isnull=True,
        )
        .select_related("objective__area", "objective__habit", "user")
        .first()
    )
    if checkpoint is None:
        raise ApiError(404, ErrorCode.NOT_FOUND, _("Not found."))
    return checkpoint


def goal_of(checkpoint: Checkpoint) -> Any:
    """The parent goal of the quarter this checkpoint became, or None."""
    return checkpoint.goals.filter(
        deleted_at__isnull=True,
        subgoal_of__isnull=True,
        horizon=GoalHorizon.QUARTERLY,
        period_start=checkpoint.period_start,
    ).first()


def state_of(checkpoint: Checkpoint, today: date) -> str:
    if checkpoint.result != CheckpointResult.PENDING:
        return str(checkpoint.result)
    return "open" if today >= opens_on(checkpoint.span, checkpoint.period_start) else "locked"


def not_open(kind: str, period_start: date) -> ApiError:
    return ApiError(
        422,
        ErrorCode.CHECKPOINT_NOT_OPEN,
        _("You can plan this period from the days before it starts."),
        extra={"opens_on": opens_on(kind, period_start).isoformat()},
    )


def plannable(user: Any, checkpoint_id: Any, windowed: bool = True) -> Checkpoint:
    """An open quarter or month of an active objective, with no goal of its own: the only
    kinds that take habits and a routine. Only a quarter becomes the goal of the quarter, which
    has its own dates (R34), so it is not `windowed`."""
    checkpoint = checkpoint_for(user, checkpoint_id)
    today = local_today(user)
    if (
        checkpoint.span not in (REQUIRED_SPANS if windowed else (CheckpointSpan.QUARTER,))
        or checkpoint.result != CheckpointResult.PENDING
        or checkpoint.period_end < today
        or not checkpoint.objective.is_open
        or goal_of(checkpoint) is not None
    ):
        raise ApiError(
            422,
            ErrorCode.CHECKPOINT_NOT_PLANNABLE,
            _(
                "Only an open quarter or month of an active objective, without a goal, takes a plan."
            ),
        )
    if windowed and state_of(checkpoint, today) == "locked":
        raise not_open(checkpoint.span, checkpoint.period_start)
    return checkpoint


def _clean_expected(objective: Objective, data: dict[str, Any], errors: Errors) -> dict[str, Any]:
    """A measured objective expects a value of its range; an achievement, a text."""
    value, text = data.get("expected_value"), (data.get("expected_text") or "").strip() or None
    if not objective.is_measured:
        if value is not None:
            errors.add("expected_value", "not_allowed", _("An achievement has no measure."))
        if text is None:
            errors.add("expected_text", "required", _("This field is required."))
        return {"expected_value": None, "expected_text": text}
    start, target = objective.start_value or 0, objective.target or 0
    if value is None:
        errors.add("expected_value", "required", _("This field is required."))
    elif not min(start, target) <= value <= max(start, target):
        errors.add(
            "expected_value", "out_of_order", _("Use a value between the start and the target.")
        )
    return {"expected_value": value, "expected_text": text}


@transaction.atomic
def add_checkpoint(objective: Objective, data: dict[str, Any], prefix: str = "") -> Checkpoint:
    if not objective.is_open:
        raise ApiError(422, ErrorCode.OBJECTIVE_NOT_ACTIVE, _("Reopen the objective first."))
    bounds = span_bounds(data["span"], data["period_start"])
    if (
        bounds is None
        or bounds[0].year != objective.vision.year
        or bounds[0] > objective.deadline
        or bounds[1] < local_today(objective.user)
    ):
        raise ApiError(
            422,
            ErrorCode.CHECKPOINT_PERIOD_INVALID,
            _("Choose a half-year, a quarter or a month of the year, up to the deadline."),
        )
    errors = Errors()
    expected = _clean_expected(objective, data, errors)
    _raise_prefixed(errors, prefix)
    try:
        with transaction.atomic():
            return Checkpoint.objects.create(
                user=objective.user,
                objective=objective,
                span=data["span"],
                period_start=bounds[0],
                period_end=bounds[1],
                **expected,
            )
    except IntegrityError as exc:
        raise ApiError(
            409, ErrorCode.CHECKPOINT_PERIOD_TAKEN, _("That period already has a checkpoint.")
        ) from exc


@transaction.atomic
def add_checkpoints(objective: Objective, rows: list[dict[str, Any]]) -> None:
    """Adds all of them or, if one is refused, none (R33)."""
    for index, row in enumerate(rows):
        add_checkpoint(objective, row, prefix=f"checkpoints.{index}.")


def _raise_prefixed(errors: Errors, prefix: str) -> None:
    if not prefix:
        errors.raise_if_any()
        return
    try:
        errors.raise_if_any()
    except ApiError as exc:
        exc.errors = {f"{prefix}{name}": items for name, items in (exc.errors or {}).items()}
        raise


def _ensure_not_closed(checkpoint: Checkpoint) -> None:
    if checkpoint.result != CheckpointResult.PENDING or checkpoint.period_end < local_today(
        checkpoint.user
    ):
        raise ApiError(
            409, ErrorCode.CHECKPOINT_CLOSED, _("A checkpoint that has ended does not change.")
        )


@transaction.atomic
def update_checkpoint(checkpoint: Checkpoint, data: dict[str, Any]) -> Checkpoint:
    _ensure_not_closed(checkpoint)
    objective = checkpoint.objective
    errors = Errors()
    names = ("expected_value", "expected_text")
    if any(name in data for name in names):
        merged = {name: data.get(name, getattr(checkpoint, name)) for name in names}
        for name, value in _clean_expected(objective, merged, errors).items():
            setattr(checkpoint, name, value)
    if "done" in data:
        if objective.is_measured:
            errors.add("done", "not_allowed", _("A measured checkpoint follows its value."))
        checkpoint.done = data["done"]
    errors.raise_if_any()
    checkpoint.save()
    return checkpoint


def in_use() -> ApiError:
    return ApiError(
        409,
        ErrorCode.OBJECTIVE_IN_USE,
        _("Close its goal and move its calendar habits first."),
    )


def ensure_free(checkpoints: Any) -> None:
    """No active goal and no calendar habit hangs from `checkpoints` (flow 21, decision 9)."""
    from goals.models import Goal
    from habits.models import Habit

    if (
        Goal.objects.live().filter(checkpoint__in=checkpoints, status=GoalStatus.ACTIVE).exists()
        or Habit.objects.live()
        .filter(checkpoint__in=checkpoints, link_type=LinkType.CALENDAR)
        .exists()
    ):
        raise in_use()


def remove(checkpoints: list[Checkpoint]) -> None:
    from habits.models import Habit
    from habits.services.habits import set_habit_goal

    for habit in Habit.objects.live().filter(checkpoint__in=checkpoints).select_related("user"):
        set_habit_goal(habit, None)
    from plans.services.owners import Owner
    from plans.services.routines import delete_routine
    from plans.services.tasks import delete_list, refresh

    now = timezone.now()
    for checkpoint in checkpoints:
        delete_list(Owner("checkpoint", checkpoint))
        delete_routine(Owner("checkpoint", checkpoint))
        refresh(Owner("checkpoint", checkpoint))
        checkpoint.deleted_at = now
        checkpoint.save(update_fields=["deleted_at", "updated_at"])


def _ensure_not_last(checkpoint: Checkpoint) -> None:
    """The last one of a quarter or a month stays, so the year keeps its minimum (R33). Those of
    a dropped objective do not count."""
    objective = checkpoint.objective
    if checkpoint.span not in REQUIRED_SPANS or objective.status == ObjectiveStatus.DROPPED:
        return
    Vision.objects.select_for_update().get(id=objective.vision_id)
    others = Checkpoint.objects.filter(
        objective__vision=objective.vision_id,
        objective__deleted_at__isnull=True,
        deleted_at__isnull=True,
        span=checkpoint.span,
        period_start=checkpoint.period_start,
    ).exclude(Q(id=checkpoint.id) | Q(objective__status=ObjectiveStatus.DROPPED))
    if not others.exists():
        raise ApiError(
            409,
            ErrorCode.CHECKPOINT_REQUIRED,
            _("It is the only one of its period. Add one from another objective there first."),
        )


@transaction.atomic
def delete_checkpoint(checkpoint: Checkpoint) -> None:
    _ensure_not_closed(checkpoint)
    lock_change_seq()  # before the row lock (ADR 0013, lock order)
    ensure_free([checkpoint])
    _ensure_not_last(checkpoint)
    remove([checkpoint])


def _release_habits(checkpoint: Checkpoint) -> None:
    """As a closed goal does (flow 14, decision 6): free habits leave, calendar
    habits stay linked, and both take a 30-day horizon next."""
    from habits.models import Habit

    for habit in Habit.objects.live().filter(checkpoint=checkpoint):
        fields = ["horizon_days", "updated_at"]
        habit.horizon_days = DEFAULT_HORIZON_DAYS
        if habit.link_type != LinkType.CALENDAR:
            habit.checkpoint = None
            fields.append("checkpoint")
        habit.save(update_fields=fields)


def _is_reached(checkpoint: Checkpoint, value: int | None) -> bool:
    objective = checkpoint.objective
    if objective.is_measured:
        return reached(objective, value, checkpoint.expected_value)
    achieved = objective.achieved_on
    return checkpoint.done or (achieved is not None and achieved <= checkpoint.period_end)


@transaction.atomic
def close_checkpoint(checkpoint_id: Any, now: datetime) -> None:
    lock_change_seq()  # before the row lock (ADR 0013, lock order)
    checkpoint = (
        Checkpoint.objects.select_for_update(of=("self",))
        .select_related("objective__habit", "user")
        .get(id=checkpoint_id)
    )
    if checkpoint.result != CheckpointResult.PENDING:
        return
    checkpoint.final_value = value_on(checkpoint.objective, checkpoint.period_end)
    checkpoint.result = (
        CheckpointResult.REACHED
        if _is_reached(checkpoint, checkpoint.final_value)
        else CheckpointResult.MISSED
    )
    checkpoint.closed_at = now
    checkpoint.save(update_fields=["final_value", "result", "closed_at", "updated_at"])
    _release_habits(checkpoint)


def close_due_checkpoints(user: Any, today: date, now: datetime) -> int:
    due = list(
        Checkpoint.objects.filter(
            user=user,
            deleted_at__isnull=True,
            objective__deleted_at__isnull=True,
            result=CheckpointResult.PENDING,
            period_end__lt=today,
        ).values_list("id", flat=True)
    )
    for checkpoint_id in due:
        close_checkpoint(checkpoint_id, now)
    return len(due)


def notify_windows(user: Any, today: date) -> None:
    """One notice when the window of a quarter opens, and one the day before it
    starts if some checkpoint has no goal and no habit (flow 21)."""
    from habits.models import Habit
    from notifications.services.receivers import notify_checkpoints

    coming = [
        c
        for c in Checkpoint.objects.filter(
            user=user,
            span=CheckpointSpan.QUARTER,
            deleted_at__isnull=True,
            objective__deleted_at__isnull=True,
            objective__status__in=OPEN_OBJECTIVE,
            result=CheckpointResult.PENDING,
            period_start__gt=today,
        )
        if opens_on(c.span, c.period_start) <= today
    ]
    if not coming:
        return
    start = coming[0].period_start  # windows of two quarters never overlap
    notify_checkpoints(user.id, NotificationType.CHECKPOINT_WINDOW_OPEN, start, coming)
    if today != start - timedelta(days=1):
        return
    planned = set(
        Habit.objects.live().filter(checkpoint__in=coming).values_list("checkpoint_id", flat=True)
    )
    empty = [c for c in coming if c.id not in planned and goal_of(c) is None]
    if empty:
        notify_checkpoints(user.id, NotificationType.CHECKPOINT_UNPLANNED, start, empty)
