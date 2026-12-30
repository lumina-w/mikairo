"""Close, archive and reschedule a goal (flow 14, decisions 1, 2, 5, 6 and 7).

A parent goal and its sub-goals close together, each with its own result:
approved when every one of its own metrics reached its minimum. Closing pays
or deducts coins once per goal (keyed by goal and reason), payments before
penalties, and locks a monthly or quarterly horizon when a parent goal's
penalty was not covered.
"""

from datetime import datetime
from decimal import Decimal
from functools import partial
from typing import Any

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.enums import (
    DEFAULT_HORIZON_DAYS,
    GoalHorizon,
    GoalStatus,
    HabitStatus,
    LinkType,
    NotificationType,
)
from core.errors import ApiError, ErrorCode
from core.models import lock_change_seq
from core.time import local_today
from goals.models import Goal
from goals.services.goals import LOCKABLE
from goals.services.progress import closing_ends_on, is_due, reached_minimum, refresh_goal
from goals.signals import goal_closed

GOAL_COINS: dict[str, int] = {
    GoalHorizon.WEEKLY: 20,
    GoalHorizon.MONTHLY: 100,
    GoalHorizon.QUARTERLY: 300,
}
SUBGOAL_SHARE_PCT = 30
HALF = Decimal("50.00")
PENALTY_FACTOR = 2


def goal_reward(goal: Goal) -> int:
    base = GOAL_COINS[goal.horizon]
    return base * SUBGOAL_SHARE_PCT // 100 if goal.is_subgoal else base


def _owner(goal: Goal) -> Goal:
    return goal.subgoal_of or goal


def _approved(goal: Goal) -> bool:
    metrics = list(goal.metrics.filter(deleted_at__isnull=True))
    return bool(metrics) and all(reached_minimum(m) for m in metrics)


def _release_habits(family: list[Goal]) -> None:
    """Decision 6: free habits leave the goal; calendar habits stay linked to it.
    Both take a 30-day horizon once their current one closes on its own rule."""
    from habits.models import Habit

    for habit in Habit.objects.live().filter(goal__in=family):
        fields = ["horizon_days", "updated_at"]
        habit.horizon_days = DEFAULT_HORIZON_DAYS
        if habit.link_type != LinkType.CALENDAR:
            habit.goal = None
            fields.append("goal")
        habit.save(update_fields=fields)


@transaction.atomic
def close_goal(goal: Goal, now: datetime | None = None, by_job: bool = False) -> Goal:
    """Close a parent goal and its sub-goals (idempotent: a closed goal is left as is)."""
    from gamification.models import GoalLock
    from gamification.services.coins import settle_goal

    lock_change_seq()  # before the row locks (ADR 0013, lock order)
    owner = Goal.objects.select_for_update().get(id=_owner(goal).id)
    if owner.status != GoalStatus.ACTIVE:
        return owner
    now = now or timezone.now()
    family = [owner, *owner.subgoals.live().filter(status=GoalStatus.ACTIVE)]
    for item in family:
        refresh_goal(item)
    results = {item.id: _approved(item) for item in family}
    ordered = sorted(family, key=lambda item: not results[item.id])  # payments first
    for item in ordered:
        reward = goal_reward(item)
        amount = reward if results[item.id] else -PENALTY_FACTOR * reward
        moved, uncovered = settle_goal(item, amount)
        if uncovered and item is owner and owner.horizon in LOCKABLE:
            GoalLock.objects.get_or_create(
                user=owner.user,
                goal=owner,
                defaults={"horizon": owner.horizon, "uncovered_amount": uncovered},
            )
        item.coins = moved
        item.status = GoalStatus.APPROVED if results[item.id] else GoalStatus.FAILED
        item.closed_at = now
        item.save(update_fields=["coins", "status", "closed_at", "updated_at"])
        goal_closed.send(Goal, goal=item)
    _release_habits(family)
    if by_job:
        from notifications.services.receivers import notify

        transaction.on_commit(
            partial(
                notify,
                owner.user_id,
                NotificationType.GOAL_CLOSED,
                {"goal_id": str(owner.id), "status": owner.status},
            )
        )
    return owner


def close_by_user(goal: Goal) -> Goal:
    """'Close now' inside the closing window (decision 1)."""
    owner = _owner(goal)
    if owner.status != GoalStatus.ACTIVE:
        raise ApiError(422, ErrorCode.GOAL_NOT_OPEN, _("That goal is closed."))
    if not is_due(owner):
        raise ApiError(409, ErrorCode.GOAL_NOT_DUE, _("The goal closes after its deadline."))
    return close_goal(owner)


def close_due_goals(user: Any, now: datetime | None = None) -> int:
    """The evaluation job: refresh every open goal and close those whose window ended."""
    from goals.services.progress import refresh_family

    today = local_today(user, now)
    closed = 0
    for goal in Goal.objects.live().filter(
        user=user, subgoal_of__isnull=True, status=GoalStatus.ACTIVE
    ):
        if today > closing_ends_on(goal):
            close_goal(goal, now, by_job=True)
            closed += 1
        else:
            refresh_family(goal)
            _check_pace(goal, today)
    return closed


def _check_pace(goal: Goal, today: Any) -> None:
    """Flow 18 decision 6: one notice when half the goal's days are gone and its
    progress is below the expected pace."""
    from goals.services.progress import expected_pct
    from notifications.services.receivers import notify_goal_progress

    expected = expected_pct(goal, today)
    if expected >= HALF and goal.progress_pct < expected:
        notify_goal_progress(goal, goal.progress_pct, expected)


def _linked_ids(goals: list[Goal]) -> set[Any]:
    """Habits linked to `goals` now or during their period (free habits leave at closing)."""
    from habits.models import Habit, HabitHorizon

    now_linked = Habit.objects.live().filter(goal__in=goals).values_list("id", flat=True)
    once_linked = HabitHorizon.objects.filter(goal__in=goals).values_list("habit_id", flat=True)
    return {*now_linked, *once_linked}


def period_habit_ids(goal: Goal) -> list[Any]:
    """Active habits linked to `goal` now or during its period, not taken since by another
    goal or checkpoint: what a reschedule carries over and the archive offer lists."""
    from habits.models import Habit

    return list(
        Habit.objects.live()
        .filter(id__in=_linked_ids([goal]), status=HabitStatus.ACTIVE)
        .filter(Q(goal=goal) | Q(goal=None, checkpoint=None))
        .order_by("created_at")
        .values_list("id", flat=True)
    )


@transaction.atomic
def archive_goal(goal: Goal, habit_ids: list[Any]) -> Goal:
    """Archive an approved goal (with its approved sub-goals) and the chosen habits."""
    from habits.models import Habit
    from habits.services.habits import archive_habit

    if goal.status != GoalStatus.APPROVED:
        raise ApiError(
            422, ErrorCode.GOAL_NOT_APPROVED, _("Only an approved goal can be archived.")
        )
    goals = [goal, *goal.subgoals.live().filter(status=GoalStatus.APPROVED)]
    wanted = set(habit_ids)
    if wanted - _linked_ids(goals):
        raise ApiError(
            422,
            ErrorCode.GOAL_BRANCH_MISMATCH,
            _("Choose only habits linked to this goal."),
        )
    for habit in Habit.objects.live().filter(user=goal.user, id__in=wanted):
        archive_habit(habit)
    for item in goals:
        item.status = GoalStatus.ARCHIVED
        item.save(update_fields=["status", "updated_at"])
    return goal


@transaction.atomic
def unarchive_goal(goal: Goal) -> Goal:
    """Bring an archived goal and its archived sub-goals back as approved. The result, the
    coins and the archived habits stay as they are; any other goal is left alone."""
    for item in [goal, *goal.subgoals.live()]:
        if item.status == GoalStatus.ARCHIVED:
            item.status = GoalStatus.APPROVED
            item.save(update_fields=["status", "updated_at"])
    return goal


def reschedulable(user: Any, goal_id: Any, horizon: str | None) -> Goal:
    """The failed parent goal a new goal replaces (decision 7)."""
    from goals.services.goals import goal_for

    old = goal_for(user, goal_id)
    if (
        old.is_subgoal
        or old.status != GoalStatus.FAILED
        or old.rescheduled_to_id is not None
        or (horizon is not None and horizon != old.horizon)
    ):
        raise ApiError(
            422,
            ErrorCode.GOAL_NOT_RESCHEDULABLE,
            _("Only a failed goal is rescheduled, once, in its own horizon."),
        )
    return old


def finish_reschedule(old: Goal, new: Goal, move_linked: bool = True) -> None:
    """Mark the failed goal, move its pending tasks to the new one and copy its routine
    there. `move_linked` also moves the habits still linked to it (its calendar habits)."""
    from goals.services.goals import check_branch
    from habits.models import Habit
    from habits.services.habits import set_habit_goal

    family = [old, *old.subgoals.live()] if move_linked else []
    for habit in (
        Habit.objects.live().filter(goal__in=family).select_related("subcategory__category")
    ):
        check_branch(habit.subcategory.category, new)
        set_habit_goal(habit, new)
    from plans.services.owners import Owner
    from plans.services.routines import copy_routine
    from plans.services.tasks import carry_pending

    carry_pending(Owner("goal", old), Owner("goal", new))
    copy_routine(Owner("goal", old), Owner("goal", new))
    old.status = GoalStatus.RESCHEDULED
    old.rescheduled_to = new
    old.save(update_fields=["status", "rescheduled_to", "updated_at"])
