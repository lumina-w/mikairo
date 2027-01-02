from django.conf import settings
from django.db import models

from core.enums import GoalHorizon
from core.models import BaseModel


class CoinReason(models.TextChoices):
    HABIT_MINIMUM = "habit_minimum", "habit_minimum"
    HABIT_PARTIAL = "habit_partial", "habit_partial"
    HABIT_TARGET = "habit_target", "habit_target"
    HABIT_FAILED = "habit_failed", "habit_failed"
    HORIZON_BONUS = "horizon_bonus", "horizon_bonus"
    FREEZE_PURCHASE = "freeze_purchase", "freeze_purchase"
    GOAL_LOCK_REPURCHASE = "goal_lock_repurchase", "goal_lock_repurchase"
    ADJUSTMENT = "adjustment", "adjustment"
    GOAL_APPROVED = "goal_approved", "goal_approved"
    GOAL_FAILED = "goal_failed", "goal_failed"
    FOCUS_LEFT = "focus_left", "focus_left"


class FreezeStatus(models.TextChoices):
    AVAILABLE = "available", "available"
    USED = "used", "used"


class FreezeSource(models.TextChoices):
    PURCHASE = "purchase", "purchase"
    BONUS = "bonus", "bonus"  # an approved implementation horizon (flow 19 decision 3)


class FreezeRefusal(models.TextChoices):
    """Why today of a habit cannot be protected (R19); also the error codes."""

    NOT_ELIGIBLE = "freeze_habit_not_eligible", "freeze_habit_not_eligible"
    NOT_DUE = "freeze_day_not_due", "freeze_day_not_due"
    ALREADY_PROTECTED = "period_already_protected", "period_already_protected"
    NOT_FAILED = "period_not_failed", "period_not_failed"
    WEEK_USED = "freeze_week_used", "freeze_week_used"
    CONSECUTIVE = "freeze_consecutive_day", "freeze_consecutive_day"
    DAY_TAKEN = "freeze_day_taken", "freeze_day_taken"


class FreezeEvent(models.TextChoices):
    """What happened to a freeze, in its history (flow 19 decision 10)."""

    PURCHASE = "purchase", "purchase"
    BONUS = "bonus", "bonus"
    USED = "used", "used"


class TransactionKind(models.TextChoices):
    """The groups the coin history filters by; each reason belongs to one."""

    HABITS = "habits", "habits"
    GOALS = "goals", "goals"
    PURCHASES = "purchases", "purchases"
    BONUSES = "bonuses", "bonuses"


class StreakFreeze(BaseModel):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="streak_freezes"
    )
    status = models.CharField(
        max_length=10, choices=FreezeStatus.choices, default=FreezeStatus.AVAILABLE
    )
    source = models.CharField(
        max_length=8, choices=FreezeSource.choices, default=FreezeSource.PURCHASE
    )
    purchased_at = models.DateTimeField(auto_now_add=True)
    used_on_habit = models.ForeignKey(
        "habits.Habit", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    used_on_date = models.DateField(null=True, blank=True)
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
    horizon = models.ForeignKey(
        "habits.HabitHorizon", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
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
    horizon = models.CharField(max_length=10, choices=GoalHorizon.choices)
    goal = models.ForeignKey("goals.Goal", on_delete=models.CASCADE, related_name="+")
    uncovered_amount = models.PositiveIntegerField()
    repurchased_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self) -> str:
        return f"{self.horizon} lock {self.uncovered_amount}"
