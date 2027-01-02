"""Coin movements of a user, by kind (R18, flow 19 decision 9)."""

from typing import Any

from django.db.models import QuerySet

from gamification.models import CoinReason, CoinTransaction, TransactionKind

REASONS_OF: dict[str, tuple[str, ...]] = {
    TransactionKind.HABITS: (
        CoinReason.HABIT_MINIMUM,
        CoinReason.HABIT_PARTIAL,
        CoinReason.HABIT_TARGET,
        CoinReason.HABIT_FAILED,
        CoinReason.FOCUS_LEFT,
    ),
    TransactionKind.GOALS: (CoinReason.GOAL_APPROVED, CoinReason.GOAL_FAILED),
    TransactionKind.PURCHASES: (CoinReason.FREEZE_PURCHASE, CoinReason.GOAL_LOCK_REPURCHASE),
    TransactionKind.BONUSES: (CoinReason.HORIZON_BONUS, CoinReason.ADJUSTMENT),
}


def transactions_of(user: Any, kind: str | None = None) -> QuerySet[CoinTransaction]:
    """Newest first; every movement without a kind."""
    rows = CoinTransaction.objects.filter(user=user).order_by("-created_at", "-id")
    return rows.filter(reason__in=REASONS_OF[kind]) if kind else rows
