"""Coins (R18), the purchase of streak freezes (R19), the horizon bonus and the goal
lock repurchase (flow 19, ADR 0019 section 6). `freezes` applies the freezes."""

import re
from datetime import datetime, timedelta
from typing import Any

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core.enums import HorizonBonus, HorizonResult
from core.errors import ApiError
from gamification.models import (
    CoinReason,
    CoinTransaction,
    FreezeSource,
    FreezeStatus,
    GoalLock,
    StreakFreeze,
)
from habits.models import HabitHorizon, HabitStatus
from tracking import scoring
from tracking.models import PeriodResult
from tracking.services.evaluation import rule_of

MINIMUM, PARTIAL, TARGET, FAILED = "minimum", "partial", "target", "failed"
LEVEL_REASON = {
    MINIMUM: CoinReason.HABIT_MINIMUM,
    PARTIAL: CoinReason.HABIT_PARTIAL,
    TARGET: CoinReason.HABIT_TARGET,
    FAILED: CoinReason.HABIT_FAILED,
}
# Leaving a run or a session this soon after its start is free (R18).
FREE_LEAVE = timedelta(seconds=60)


def locked_user(user_id: Any) -> Any:
    return get_user_model().objects.select_for_update().get(id=user_id)


def _record(user: Any, amount: int, reason: str, key: str, **links: Any) -> CoinTransaction | None:
    """Write one transaction and move the cached balance; never below zero."""
    if amount < 0:
        amount = -min(-amount, user.coin_balance)
    if amount == 0:
        return None
    user.coin_balance += amount
    user.save(update_fields=["coin_balance", "updated_at"])
    return CoinTransaction.objects.create(
        user=user,
        amount=amount,
        reason=reason,
        idempotency_key=key,
        balance_after=user.coin_balance,
        **links,
    )


def habit_coins() -> dict[str, dict[str, int]]:
    """Flow 19 decision 1: coins by frequency and result; a failure deducts twice
    the minimum."""
    base = {
        MINIMUM: settings.COINS_MINIMUM,
        PARTIAL: settings.COINS_PARTIAL,
        TARGET: settings.COINS_TARGET,
    }
    return {
        frequency: {**{k: v * factor for k, v in base.items()}, FAILED: -2 * base[MINIMUM] * factor}
        for frequency, factor in settings.COIN_FREQUENCY_MULTIPLIER.items()
    }


def result_level(result: PeriodResult) -> str:
    """Minimum, partial, target or failed. A day uses its day state; a longer
    period is partial when approved with at least half of the needed
    occurrences at the target (decision 1)."""
    state = result.state
    if state == scoring.FAILED:
        return FAILED
    if state in (scoring.MINIMUM, scoring.PARTIAL, scoring.TARGET):
        return state
    if state == scoring.APPROVED_TARGET:
        return TARGET
    needed = scoring.required_for(
        rule_of(result.horizon, result.config_version), result.due_occurrences
    )
    return PARTIAL if 2 * result.target_occurrences >= needed else MINIMUM


def desired_coins(result: PeriodResult) -> tuple[str, int]:
    """The reason and amount a closed primary period deserves. A frozen day keeps
    its failure (decision 4)."""
    level = result_level(result)
    return LEVEL_REASON[level], habit_coins()[result.config_version.frequency][level]


@transaction.atomic
def settle_period(result: PeriodResult) -> None:
    """Bring the coins of one period to what it deserves, once per change.

    `PeriodResult.coins` keeps the amount last settled, so a penalty capped by
    an empty balance is not chased later, and an unchanged result moves nothing.
    """
    reason, wanted = desired_coins(result)
    if result.coins == wanted:
        return
    user = locked_user(result.user_id)
    prefix = f"{result.habit_id}:{result.period_start}"
    existing = CoinTransaction.objects.filter(
        user=user, idempotency_key__regex=rf"^(earn|adjust|habit):{re.escape(prefix)}(:|$)"
    )
    actual = existing.aggregate(total=Sum("amount"))["total"] or 0
    diff = wanted - actual
    if diff != 0:
        first = not existing.exists()
        _record(
            user,
            diff,
            reason if first else CoinReason.ADJUSTMENT,
            f"habit:{prefix}" if first else f"adjust:{prefix}:{existing.count()}",
            habit_id=result.habit_id,
            period_start=result.period_start,
        )
    PeriodResult.objects.filter(id=result.id).update(coins=wanted)
    result.coins = wanted


def on_period_evaluated(
    sender: Any, result: PeriodResult, previous: Any = None, **kwargs: Any
) -> None:
    settle_period(result)


@transaction.atomic
def charge_left(timed: Any, left_at: datetime) -> None:
    """R18: the user left an open stopwatch run or focus session without saving.

    Once per run or session, by the device instants: the first minute of wall
    clock is free, pauses included. Also free when its habit is archived or
    deleted, since the user did not choose to lose that time.
    """
    habit = timed.habit
    if left_at - timed.started_at < FREE_LEAVE:
        return
    if habit.status == HabitStatus.ARCHIVED or habit.deleted_at is not None:
        return
    user = locked_user(timed.user_id)
    key = f"focus_left:{timed.id}"
    if not CoinTransaction.objects.filter(user=user, idempotency_key=key).exists():
        _record(user, -settings.FOCUS_LEAVE_COINS, CoinReason.FOCUS_LEFT, key, habit=habit)


def goal_coins() -> dict[str, dict[str, int]]:
    """Coins of a closed goal by horizon, and of its sub-goals (R18, flow 14 decision 5)."""
    from goals.services.closing import GOAL_COINS, PENALTY_FACTOR, SUBGOAL_SHARE_PCT

    out = {}
    for horizon, coins in GOAL_COINS.items():
        subgoal = coins * SUBGOAL_SHARE_PCT // 100
        out[str(horizon)] = {
            "approved": coins,
            "failed": -PENALTY_FACTOR * coins,
            "subgoal_approved": subgoal,
            "subgoal_failed": -PENALTY_FACTOR * subgoal,
        }
    return out


def wallet(user: Any) -> dict[str, Any]:
    return {
        "balance": user.coin_balance,
        "available_freezes": StreakFreeze.objects.filter(
            user=user, status=FreezeStatus.AVAILABLE
        ).count(),
        "streak_freeze_price": settings.STREAK_FREEZE_PRICE,
        "streak_freeze_max_available": settings.STREAK_FREEZE_MAX_AVAILABLE,
        "habit_coins": habit_coins(),
        "goal_coins": goal_coins(),
        "horizon_bonus_coins": settings.STREAK_FREEZE_PRICE,
        "focus_leave_coins": settings.FOCUS_LEAVE_COINS,
    }


@transaction.atomic
def purchase_freeze(user: Any, key: str) -> StreakFreeze:
    """Charge the price for one available freeze (R19).

    The user row lock serializes purchases, so the limit of
    `STREAK_FREEZE_MAX_AVAILABLE` holds under concurrency. A refused
    purchase writes nothing: no transaction, no freeze.
    """
    locked = locked_user(user.id)
    price = settings.STREAK_FREEZE_PRICE
    held = StreakFreeze.objects.filter(user=locked, status=FreezeStatus.AVAILABLE).count()
    if held >= settings.STREAK_FREEZE_MAX_AVAILABLE:
        raise ApiError(
            422,
            "freeze_limit_reached",
            _("You already hold the maximum number of streak freezes."),
            extra={"max_available": settings.STREAK_FREEZE_MAX_AVAILABLE},
        )
    if locked.coin_balance < price:
        raise ApiError(422, "insufficient_coins", _("You do not have enough coins."))
    freeze = StreakFreeze.objects.create(user=locked)
    _record(locked, -price, CoinReason.FREEZE_PURCHASE, f"purchase:{key}", streak_freeze=freeze)
    user.coin_balance = locked.coin_balance
    return freeze


def on_horizon_closing(sender: Any, horizon: HabitHorizon, **kwargs: Any) -> None:
    """Decision 3: the first approved closing of a horizon gives a freeze while the
    user holds fewer than the maximum, coins otherwise; never taken back."""
    if horizon.result != HorizonResult.APPROVED or horizon.bonus is not None:
        return
    user = locked_user(horizon.user_id)
    held = StreakFreeze.objects.filter(user=user, status=FreezeStatus.AVAILABLE).count()
    if held < settings.STREAK_FREEZE_MAX_AVAILABLE:
        StreakFreeze.objects.create(user=user, source=FreezeSource.BONUS)
        horizon.bonus = HorizonBonus.FREEZE
    else:
        _record(
            user,
            settings.STREAK_FREEZE_PRICE,
            CoinReason.HORIZON_BONUS,
            f"bonus:{horizon.id}",
            habit_id=horizon.habit_id,
            horizon=horizon,
        )
        horizon.bonus = HorizonBonus.COINS
    horizon.save(update_fields=["bonus", "updated_at"])


@transaction.atomic
def repurchase_horizon(user: Any, horizon: str, key: str) -> int:
    """Decision 6: one payment of the sum of the open locks of a horizon lifts them
    all; all or nothing. Returns the price paid."""
    locked = locked_user(user.id)
    locks = list(
        GoalLock.objects.select_for_update().filter(
            user=locked, horizon=horizon, repurchased_at__isnull=True
        )
    )
    if not locks:
        raise ApiError(404, "not_found", _("That horizon is not locked."))
    price = sum(lock.uncovered_amount for lock in locks)
    if locked.coin_balance < price:
        raise ApiError(422, "insufficient_coins", _("You do not have enough coins."))
    _record(locked, -price, CoinReason.GOAL_LOCK_REPURCHASE, f"repurchase:{key}")
    now = timezone.now()
    for lock in locks:
        lock.repurchased_at = now
        lock.save(update_fields=["repurchased_at", "updated_at"])
    user.coin_balance = locked.coin_balance
    return price


def export_transactions(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "amount": t.amount,
            "reason": t.reason,
            "habit": str(t.habit_id or ""),
            "period_start": t.period_start,
            "balance_after": t.balance_after,
            "created_at": t.created_at,
        }
        for t in CoinTransaction.objects.filter(user=user).order_by("created_at")
    ]


def export_freezes(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(f.id),
            "status": f.status,
            "purchased_at": f.purchased_at,
            "used_on_habit": str(f.used_on_habit_id or ""),
            "source": f.source,
            "used_on_date": f.used_on_date,
        }
        for f in StreakFreeze.objects.filter(user=user).order_by("purchased_at")
    ]


def export_goal_locks(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(lock.id),
            "horizon": lock.horizon,
            "goal": str(lock.goal_id),
            "uncovered_amount": lock.uncovered_amount,
            "repurchased_at": lock.repurchased_at,
            "created_at": lock.created_at,
        }
        for lock in GoalLock.objects.filter(user=user)
    ]


@transaction.atomic
def settle_goal(goal: Any, amount: int) -> tuple[int, int]:
    """Pay (amount > 0) or deduct (amount < 0) a closed goal's coins once (flow 14,
    decision 5). Returns the coins moved and the part of a penalty the balance
    could not cover."""
    user = locked_user(goal.user_id)
    reason = CoinReason.GOAL_APPROVED if amount > 0 else CoinReason.GOAL_FAILED
    key = f"goal:{goal.id}:{reason}"
    existing = CoinTransaction.objects.filter(user=user, idempotency_key=key).first()
    if existing is not None:
        moved = existing.amount
    else:
        row = _record(user, amount, reason, key, goal=goal)
        moved = row.amount if row is not None else 0
    uncovered = -amount + moved if amount < 0 else 0
    return moved, uncovered
