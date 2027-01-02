"""What a plan hangs from: a checkpoint of the vision or a goal (R35)."""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Any, Literal

from django.utils.translation import gettext_lazy as _

from core.enums import CheckpointResult, GoalStatus
from core.errors import ApiError, ErrorCode
from core.models import lock_change_seq
from core.time import local_midnight, local_today
from goals.models import Goal
from vision.models import Checkpoint
from vision.services.periods import opens_on

Kind = Literal["checkpoint", "goal"]


@dataclass(frozen=True)
class Owner:
    kind: Kind
    row: Any

    @property
    def link(self) -> dict[str, Any]:
        """The owner columns of a row of its plan."""
        other: Kind = "goal" if self.kind == "checkpoint" else "checkpoint"
        return {self.kind: self.row, other: None}

    @property
    def first_day(self) -> date:
        return self.row.period_start

    @property
    def last_day(self) -> date:
        """The last day a task can take: the end of the period or the deadline."""
        if self.kind == "goal":
            return self.row.deadline
        return min(self.row.period_end, self.row.objective.deadline)

    @property
    def closed_at(self) -> datetime | None:
        """Since when nothing changes, or None while it is open."""
        row = self.row
        if self.kind == "goal":
            return None if row.status == GoalStatus.ACTIVE else row.closed_at or row.updated_at
        if row.result != CheckpointResult.PENDING or row.period_end < local_today(row.user):
            return local_midnight(row.user, row.period_end + timedelta(days=1))
        if not row.objective.is_open:
            return row.objective.updated_at
        return None


def owner_of(plan_row: Any) -> Owner:
    if plan_row.goal_id is not None:
        return Owner("goal", plan_row.goal)
    return Owner("checkpoint", plan_row.checkpoint)


def needs_parent_goal() -> ApiError:
    return ApiError(
        422, ErrorCode.TASKS_NEED_PARENT_GOAL, _("The tasks of a sub-goal go in its goal.")
    )


def owner_for(
    user: Any,
    kind: Kind,
    owner_id: Any,
    lock: bool = False,
    subgoal_error: Callable[[], ApiError] = needs_parent_goal,
) -> Owner:
    """The user's own live checkpoint or goal. A sub-goal's plans go in its goal."""
    if kind == "checkpoint":
        from vision.services.checkpoints import checkpoint_for

        row: Any = checkpoint_for(user, owner_id)
        model: Any = Checkpoint
    else:
        from goals.services.goals import goal_for

        row, model = goal_for(user, owner_id), Goal
        if row.is_subgoal:
            raise subgoal_error()
    if lock:
        model.objects.select_for_update().get(id=row.id)
    return Owner(kind, row)


def tasks_closed() -> ApiError:
    return ApiError(
        409, ErrorCode.TASKS_CLOSED, _("Its period is over or its objective is not active.")
    )


def _opens_on(owner: Owner) -> date | None:
    """The first day its tasks change (R35). Those of a goal never wait: it is planned ahead."""
    if owner.kind == "goal":
        return None
    return opens_on(owner.row.span, owner.row.period_start)


def ensure_unlocked(owner: Owner, day: date) -> None:
    opens = _opens_on(owner)
    if opens is not None and day < opens:
        from vision.services.checkpoints import not_open

        raise not_open(owner.row.span, owner.row.period_start)


def editable_owner(user: Any, kind: Kind, owner_id: Any, ticking: bool = False) -> Owner:
    """Lock and return the owner whose list changes, after the change_seq lock (ADR 0013). In
    the closing window of a goal its tasks are only ticked: its period ended (R26). A
    checkpoint waits for its planning window (R33)."""
    lock_change_seq()
    owner = owner_for(user, kind, owner_id, lock=True)
    over = kind == "goal" and not ticking and owner.row.period_end < local_today(user)
    if over or owner.closed_at is not None:
        raise tasks_closed()
    if kind == "checkpoint" and _goal_of(owner.row) is not None:
        raise ApiError(
            422,
            ErrorCode.CHECKPOINT_NOT_PLANNABLE,
            _("This checkpoint is the goal of the quarter: its tasks are there."),
        )
    ensure_unlocked(owner, local_today(user))
    return owner


def _goal_of(checkpoint: Checkpoint) -> Goal | None:
    from vision.services.checkpoints import goal_of

    return goal_of(checkpoint)


def current_owner(user: Any, checkpoint_id: Any) -> Owner:
    """Where the plan of a checkpoint is now: in its goal once it became one."""
    checkpoint = owner_for(user, "checkpoint", checkpoint_id)
    goal = _goal_of(checkpoint.row)
    return checkpoint if goal is None else Owner("goal", goal)


def is_editable(owner: Owner) -> bool:
    opens = _opens_on(owner)
    if owner.closed_at is not None or (opens and local_today(owner.row.user) < opens):
        return False
    return owner.kind == "goal" or _goal_of(owner.row) is None
