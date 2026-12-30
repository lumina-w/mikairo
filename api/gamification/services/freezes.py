"""Which habits a streak freeze can protect today, and protecting one (R19, flow 19
decision 8).

A freeze protects the current day of the user, while it is open, and never a day
before or after it. `StreakFreeze.used_on_date` is what the evaluation reads when
the day closes (`tracking.services.evaluation.frozen_days`).
"""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Any

from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.errors import ApiError
from core.models import lock_change_seq
from core.time import local_midnight, local_today
from gamification.models import FreezeRefusal, FreezeStatus, StreakFreeze
from gamification.services.coins import locked_user
from habits.models import Habit, HabitStatus
from habits.schedule import DAY, WEEK, horizon_bounds
from tracking.services.evaluation import (
    Plan,
    evaluate_habit,
    plan_for,
    takes_freezes,
    version_on,
    versions_of,
)

REFUSALS: dict[str, tuple[int, Any]] = {
    FreezeRefusal.NOT_ELIGIBLE: (422, _("Only a daily habit with set days can be protected.")),
    FreezeRefusal.NOT_DUE: (422, _("This habit is not due today.")),
    FreezeRefusal.ALREADY_PROTECTED: (409, _("Today is already protected for this habit.")),
    FreezeRefusal.NOT_FAILED: (422, _("Today is already met for this habit.")),
    FreezeRefusal.WEEK_USED: (422, _("This habit already has a protected day this week.")),
    FreezeRefusal.CONSECUTIVE: (422, _("Two due days in a row of a habit cannot be protected.")),
    FreezeRefusal.DAY_TAKEN: (422, _("Another habit is already protected today.")),
}


@dataclass(frozen=True)
class FreezeOption:
    """One active habit today: `reason` is why it cannot be protected, or None."""

    habit: Habit
    reason: str | None

    @property
    def can_protect(self) -> bool:
        return self.reason is None


@dataclass(frozen=True)
class FreezeDay:
    date: date
    closes_at: datetime
    options: list[FreezeOption]


UsedDay = tuple[Any, date | None]


def _used_days(user: Any) -> list[UsedDay]:
    return list(
        StreakFreeze.objects.filter(user=user, status=FreezeStatus.USED).values_list(
            "used_on_habit_id", "used_on_date"
        )
    )


def _previous_due_day(plan: Plan, day: date) -> date | None:
    return max((i.slot.start for i in plan.items if i.is_day and i.slot.start < day), default=None)


def refusal(habit: Habit, today: date, used: Iterable[UsedDay]) -> str | None:
    """The first rule that keeps `today` of the habit from being protected, or None.

    The rules that do not apply to the habit or the day go first, so the user
    reads the reason that no other day or purchase would change.
    """
    versions = versions_of(habit)
    if (
        habit.status != HabitStatus.ACTIVE
        or not versions
        or not takes_freezes(version_on(versions, today))
    ):
        return FreezeRefusal.NOT_ELIGIBLE
    plan = plan_for(habit, today, versions)
    outcome = plan.outcome(DAY, today, today)
    if outcome is None:
        return FreezeRefusal.NOT_DUE
    used = list(used)
    mine = {day for habit_id, day in used if habit_id == habit.id}
    if today in mine:
        return FreezeRefusal.ALREADY_PROTECTED
    if outcome.met_minimum:
        return FreezeRefusal.NOT_FAILED
    if any(habit_id != habit.id and day == today for habit_id, day in used):
        return FreezeRefusal.DAY_TAKEN
    start, end = horizon_bounds(WEEK, today, habit.user.weeks)
    if any(day is not None and start <= day <= end for day in mine):
        return FreezeRefusal.WEEK_USED
    if _previous_due_day(plan, today) in mine:
        return FreezeRefusal.CONSECUTIVE
    return None


def freeze_day(user: Any) -> FreezeDay:
    """Every active habit with whether today can be protected and, if not, why."""
    today = local_today(user)
    used = _used_days(user)
    habits = (
        Habit.objects.live()
        .filter(user=user, status=HabitStatus.ACTIVE)
        .select_related("user")
        .order_by("title_key", "id")
    )
    options = [FreezeOption(habit, refusal(habit, today, used)) for habit in habits]
    return FreezeDay(today, local_midnight(user, today + timedelta(days=1)), options)


def apply_freeze(user: Any, habit: Habit, day: date) -> tuple[StreakFreeze, int]:
    """Protect today of a habit with an available freeze; returns the freeze and the
    streak. The freeze is spent for good, also when the day ends up met."""
    with transaction.atomic():
        lock_change_seq()  # before the row locks (ADR 0013, lock order)
        locked = locked_user(user.id)  # serializes the per-date rule across habits
        today = local_today(locked)
        if day != today:
            raise ApiError(422, "freeze_not_today", _("Only today can be protected."))
        reason = refusal(habit, today, _used_days(locked))
        if reason is not None:
            status, message = REFUSALS[reason]
            raise ApiError(status, reason, message)
        freeze = (
            StreakFreeze.objects.select_for_update()
            .filter(user=locked, status=FreezeStatus.AVAILABLE)
            .first()
        )
        if freeze is None:
            raise ApiError(422, "freeze_not_available", _("Buy a streak freeze first."))
        freeze.status = FreezeStatus.USED
        freeze.used_on_habit = habit
        freeze.used_on_date = today
        freeze.used_at = timezone.now()
        freeze.save()
    return freeze, evaluate_habit(habit).current_streak
