from django.conf import settings
from django.db import models

from core.enums import (
    OPEN_OBJECTIVE,
    CheckpointResult,
    CheckpointSpan,
    Currency,
    MetricDirection,
    MetricUnit,
    ObjectivePriority,
    ObjectiveStatus,
    ObjectiveType,
    ReviewDecision,
    ReviewMissing,
)
from core.models import BaseModel, ChangeSeqModel


class Vision(BaseModel, ChangeSeqModel):
    """What the user wants from a calendar year (ADR 0021, R32)."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="visions"
    )
    year = models.PositiveSmallIntegerField()
    title = models.CharField(max_length=60, null=True, blank=True)
    # The description of the cover; without a title it is shown as the title.
    phrase = models.CharField(max_length=160, null=True, blank=True)
    # What the user learned from the year, in its balance (flow 28).
    learned = models.CharField(max_length=1000, null=True, blank=True)

    class Meta:
        ordering = ["year"]
        constraints = [models.UniqueConstraint(fields=["user", "year"], name="uniq_vision_year")]

    def __str__(self) -> str:
        return str(self.year)


class ObjectiveQuerySet(models.QuerySet["Objective"]):
    def live(self) -> "ObjectiveQuerySet":
        return self.filter(deleted_at__isnull=True)


class Objective(BaseModel, ChangeSeqModel):
    """One thing the user wants in the year (R32). Its measure is empty for an
    achievement; otherwise the current value comes from the total of `habit` or
    from the readings the user records."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    vision = models.ForeignKey(Vision, on_delete=models.CASCADE, related_name="objectives")
    area = models.ForeignKey("categories.LifeArea", on_delete=models.PROTECT, related_name="+")
    type = models.CharField(max_length=12, choices=ObjectiveType.choices)
    title = models.CharField(max_length=80)
    why = models.CharField(max_length=500)
    verification = models.CharField(max_length=500, null=True, blank=True)
    item_model = models.CharField(max_length=120, null=True, blank=True)
    # "What you count on" of the Achievable step (flow 27).
    resources = models.CharField(max_length=500, null=True, blank=True)
    first_day = models.DateField()
    # The day it went to In progress; the pace counts from it (flow 28).
    started_on = models.DateField(null=True, blank=True)
    deadline = models.DateField()
    priority = models.CharField(
        max_length=8, choices=ObjectivePriority.choices, default=ObjectivePriority.NORMAL
    )
    unit = models.CharField(max_length=16, choices=MetricUnit.choices, null=True, blank=True)
    currency = models.CharField(max_length=3, choices=Currency.choices, null=True, blank=True)
    direction = models.CharField(
        max_length=4, choices=MetricDirection.choices, null=True, blank=True
    )
    start_value = models.BigIntegerField(null=True, blank=True)
    minimum = models.BigIntegerField(null=True, blank=True)
    target = models.BigIntegerField(null=True, blank=True)
    habit = models.ForeignKey(
        "habits.Habit", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    current_value = models.BigIntegerField(null=True, blank=True)
    progress_pct = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    status = models.CharField(
        max_length=8, choices=ObjectiveStatus.choices, default=ObjectiveStatus.PLANNED
    )
    achieved_on = models.DateField(null=True, blank=True)
    drop_note = models.CharField(max_length=280, null=True, blank=True)
    sort_order = models.IntegerField(default=0)
    # The objective of the year before it continues (flow 28).
    carried_from = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.SET_NULL, related_name="carried_to"
    )
    deleted_at = models.DateTimeField(null=True, blank=True)

    objects = ObjectiveQuerySet.as_manager()

    class Meta:
        ordering = ["sort_order", "created_at"]
        indexes = [models.Index(fields=["vision", "status"])]
        constraints = [
            models.UniqueConstraint(
                fields=["carried_from"],
                condition=models.Q(deleted_at__isnull=True),
                name="uniq_live_carried_objective",
            )
        ]

    def __str__(self) -> str:
        return self.title

    @property
    def is_open(self) -> bool:
        return self.status in OPEN_OBJECTIVE

    @property
    def is_measured(self) -> bool:
        return self.type != ObjectiveType.ACHIEVEMENT


class ObjectiveReading(BaseModel):
    """A value the user recorded for an objective, one per day."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    objective = models.ForeignKey(Objective, on_delete=models.CASCADE, related_name="readings")
    local_date = models.DateField()
    value = models.BigIntegerField()
    note = models.CharField(max_length=280, null=True, blank=True)

    class Meta:
        ordering = ["-local_date"]
        constraints = [
            models.UniqueConstraint(
                fields=["objective", "local_date"], name="uniq_objective_reading_day"
            )
        ]

    def __str__(self) -> str:
        return f"{self.objective_id} {self.local_date}"


class ObjectiveReview(BaseModel, ChangeSeqModel):
    """What the user decided about an objective after a quarter closed (R38)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    objective = models.ForeignKey(Objective, on_delete=models.CASCADE, related_name="reviews")
    period_start = models.DateField()
    decision = models.CharField(max_length=8, choices=ReviewDecision.choices)
    missing = models.CharField(max_length=12, choices=ReviewMissing.choices, null=True, blank=True)
    note = models.CharField(max_length=280, null=True, blank=True)

    class Meta:
        ordering = ["period_start"]
        constraints = [
            models.UniqueConstraint(
                fields=["objective", "period_start"], name="uniq_objective_review_quarter"
            )
        ]

    def __str__(self) -> str:
        return f"{self.decision} {self.period_start}"


class VisionImage(BaseModel):
    """An image of an objective, or the cover when `objective` is null. It lives in
    the database so the backups, the restore and the purge cover it."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    vision = models.ForeignKey(Vision, on_delete=models.CASCADE, related_name="images")
    objective = models.ForeignKey(
        Objective, null=True, blank=True, on_delete=models.CASCADE, related_name="images"
    )
    content = models.BinaryField()
    # What an image of an objective is for; the cover has none.
    title = models.CharField(max_length=80, null=True, blank=True)
    description = models.CharField(max_length=280, null=True, blank=True)

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["vision"],
                condition=models.Q(objective__isnull=True),
                name="uniq_vision_cover",
            )
        ]

    def __str__(self) -> str:
        return f"Image of {self.objective_id or self.vision_id}"


class Checkpoint(BaseModel, ChangeSeqModel):
    """The part of an objective expected by the end of a half-year or a quarter
    (R33). Whether it is locked or open follows from the date."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    objective = models.ForeignKey(Objective, on_delete=models.CASCADE, related_name="checkpoints")
    span = models.CharField(max_length=9, choices=CheckpointSpan.choices)
    period_start = models.DateField()
    period_end = models.DateField()
    expected_value = models.BigIntegerField(null=True, blank=True)
    expected_text = models.CharField(max_length=280, null=True, blank=True)
    done = models.BooleanField(default=False)
    result = models.CharField(
        max_length=8, choices=CheckpointResult.choices, default=CheckpointResult.PENDING
    )
    final_value = models.BigIntegerField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["period_start", "span"]
        constraints = [
            models.UniqueConstraint(
                fields=["objective", "span", "period_start"],
                condition=models.Q(deleted_at__isnull=True),
                name="uniq_live_checkpoint",
            )
        ]

    def __str__(self) -> str:
        return f"{self.span} {self.period_start}"
