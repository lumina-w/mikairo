from django.conf import settings
from django.db import models

from core.models import BaseModel


class CoinReason(models.TextChoices):
    MINIMUM_MET = "minimum_met", "minimum_met"
    TARGET_MET = "target_met", "target_met"
    STREAK_FREEZE_PURCHASE = "streak_freeze_purchase", "streak_freeze_purchase"
    ADJUSTMENT = "adjustment", "adjustment"
    GOAL_APPROVED = "goal_approved", "goal_approved"
    GOAL_FAILED = "goal_failed", "goal_failed"


class FreezeStatus(models.TextChoices):
    AVAILABLE = "available", "available"
    USED = "used", "used"


class StreakFreeze(BaseModel):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="streak_freezes"
    )
    status = models.CharField(
        max_length=10, choices=FreezeStatus.choices, default=FreezeStatus.AVAILABLE
    )
    purchased_at = models.DateTimeField(auto_now_add=True)
    used_on_habit = models.ForeignKey(
        "habits.Habit", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    used_for_period_start = models.DateField(null=True, blank=True)
    used_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["purchased_at"]


class CoinTransaction(BaseModel):
    """Every coin movement (R18). The balance is the sum, cached on the user."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="coin_transactions"
    )
    amount = models.IntegerField()
    reason = models.CharField(max_length=24, choices=CoinReason.choices)
    habit = models.ForeignKey(
        "habits.Habit", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    period_start = models.DateField(null=True, blank=True)
    goal = models.ForeignKey(
        "goals.Goal", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    streak_freeze = models.ForeignKey(
        StreakFreeze, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    idempotency_key = models.CharField(max_length=120)
    balance_after = models.PositiveIntegerField()

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["user", "idempotency_key"], name="uniq_coin_tx_key"),
            models.CheckConstraint(condition=~models.Q(amount=0), name="coin_tx_nonzero"),
        ]


class GoalLock(BaseModel):
    """A monthly or quarterly horizon locked by the uncovered penalty of a failed
    goal (ADR 0019 section 6). Written when a goal closes (flow 14), lifted by a
    repurchase (flow 19); creating a goal of that horizon is refused meanwhile."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    horizon = models.CharField(max_length=10)
    goal = models.ForeignKey("goals.Goal", on_delete=models.CASCADE, related_name="+")
    uncovered_amount = models.PositiveIntegerField()
    repurchased_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self) -> str:
        return f"{self.horizon} lock {self.uncovered_amount}"
