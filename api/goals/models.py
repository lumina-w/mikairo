from django.conf import settings
from django.db import models
from django.utils import timezone

from core.enums import (
    Currency,
    GoalHorizon,
    GoalStatus,
    MetricDirection,
    MetricKind,
    MetricUnit,
    ProcessSource,
)
from core.models import BaseModel, ChangeSeqModel


class GoalQuerySet(models.QuerySet["Goal"]):
    def live(self) -> "GoalQuerySet":
        return self.filter(deleted_at__isnull=True)


class Goal(BaseModel, ChangeSeqModel):
    """A SMART goal of a calendar week, month or quarter (ADR 0019 section 8, flow 13).

    A parent goal has `subgoal_of` null and may hang from a goal one horizon
    above (`parent`). A sub-goal lives inside a parent goal, shares its period
    and area and sits in one category of that area. Metrics count from
    `first_day` (the later of the period's start and the creation day) to the
    deadline; `coins` is what closing it paid (positive) or took (negative,
    flow 14).
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="goals"
    )
    horizon = models.CharField(max_length=10, choices=GoalHorizon.choices)
    period_start = models.DateField()
    period_end = models.DateField()
    first_day = models.DateField()
    deadline = models.DateField()
    parent = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.SET_NULL, related_name="children"
    )
    subgoal_of = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.CASCADE, related_name="subgoals"
    )
    area = models.ForeignKey("categories.LifeArea", on_delete=models.PROTECT, related_name="+")
    category = models.ForeignKey(
        "categories.LifeCategory", null=True, blank=True, on_delete=models.PROTECT, related_name="+"
    )
    # The checkpoint of the vision it comes from (R34), inherited by the goals under it.
    checkpoint = models.ForeignKey(
        "vision.Checkpoint", null=True, blank=True, on_delete=models.SET_NULL, related_name="goals"
    )
    title = models.CharField(max_length=80)
    why = models.CharField(max_length=500)
    verification = models.CharField(max_length=500)
    notes = models.CharField(max_length=2000, null=True, blank=True)
    status = models.CharField(max_length=12, choices=GoalStatus.choices, default=GoalStatus.ACTIVE)
    progress_pct = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    closed_at = models.DateTimeField(null=True, blank=True)
    coins = models.IntegerField(null=True, blank=True)
    rescheduled_to = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    sort_order = models.IntegerField(default=0)
    deleted_at = models.DateTimeField(null=True, blank=True)

    objects = GoalQuerySet.as_manager()

    class Meta:
        ordering = ["period_start", "sort_order", "created_at"]
        indexes = [models.Index(fields=["user", "horizon", "period_start"])]
        constraints = [
            models.UniqueConstraint(
                "user",
                "horizon",
                "period_start",
                condition=models.Q(subgoal_of__isnull=True, deleted_at__isnull=True),
                name="uniq_live_goal_per_period",
            ),
        ]

    def __str__(self) -> str:
        return self.title

    @property
    def is_subgoal(self) -> bool:
        return self.subgoal_of_id is not None


class GoalMetric(BaseModel, ChangeSeqModel):
    """A measure of a goal with a minimum and a target (ADR 0019 section 8)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    goal = models.ForeignKey(Goal, on_delete=models.CASCADE, related_name="metrics")
    title = models.CharField(max_length=80)
    kind = models.CharField(max_length=8, choices=MetricKind.choices)
    process_source = models.CharField(
        max_length=16, choices=ProcessSource.choices, null=True, blank=True
    )
    habit = models.ForeignKey(
        "habits.Habit", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    unit = models.CharField(max_length=16, choices=MetricUnit.choices)
    currency = models.CharField(max_length=3, choices=Currency.choices, null=True, blank=True)
    direction = models.CharField(
        max_length=4, choices=MetricDirection.choices, default=MetricDirection.UP
    )
    start_value = models.BigIntegerField(null=True, blank=True)
    minimum = models.BigIntegerField()
    target = models.BigIntegerField()
    current_value = models.BigIntegerField(null=True, blank=True)
    progress_pct = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    sort_order = models.IntegerField(default=0)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["sort_order", "created_at"]

    def __str__(self) -> str:
        return self.title


class MetricReading(BaseModel, ChangeSeqModel):
    """A value of an outcome metric: its starting value (`is_start`) or one the
    user recorded, one per day (flow 14, decision 4)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    metric = models.ForeignKey(GoalMetric, on_delete=models.CASCADE, related_name="readings")
    local_date = models.DateField()
    value = models.BigIntegerField()
    note = models.CharField(max_length=280, null=True, blank=True)
    is_start = models.BooleanField(default=False)
    # Set by the server on REST writes and by the device on pushed ones, so
    # the newest write wins across devices (flow 20, R13).
    updated_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["local_date", "-is_start", "created_at"]
        constraints = [
            models.UniqueConstraint(
                "metric",
                "local_date",
                condition=models.Q(is_start=False),
                name="uniq_metric_reading_per_day",
            ),
            models.UniqueConstraint(
                "metric", condition=models.Q(is_start=True), name="uniq_metric_start_reading"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.metric_id} {self.local_date} {self.value}"
