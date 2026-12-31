"""Action plans of a checkpoint or a goal (ADR 0021 section 5): tasks (flow 22)
and the weekly routine (flow 23), and the savings plans of an objective (flow 24)."""

from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone

from core.enums import SavingsFrequency
from core.models import BaseModel, ChangeSeqModel


class PlanRow(BaseModel, ChangeSeqModel):
    """A soft deleted row that belongs to one checkpoint or to one goal."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    checkpoint = models.ForeignKey(
        "vision.Checkpoint",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="%(class)ss",
    )
    goal = models.ForeignKey(
        "goals.Goal", null=True, blank=True, on_delete=models.CASCADE, related_name="%(class)ss"
    )
    position = models.PositiveIntegerField(default=0)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        abstract = True
        ordering = ["position", "created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(checkpoint__isnull=False, goal__isnull=True)
                | Q(checkpoint__isnull=True, goal__isnull=False),
                name="%(class)s_has_one_owner",
            )
        ]


class TaskStage(PlanRow):
    """A heading of a task list."""

    title = models.CharField(max_length=80)

    def __str__(self) -> str:
        return self.title


class Task(PlanRow):
    """Something to do once (R35). It never touches a habit, a streak or the coins."""

    stage = models.ForeignKey(
        TaskStage, null=True, blank=True, on_delete=models.SET_NULL, related_name="tasks"
    )
    title = models.CharField(max_length=120)
    description = models.CharField(max_length=280, null=True, blank=True)
    due_date = models.DateField(null=True, blank=True)
    done_at = models.DateTimeField(null=True, blank=True)
    # When it was last ticked or unticked, on the device that did it: the latest
    # tick wins, whatever was edited in between.
    ticked_at = models.DateTimeField(null=True, blank=True)

    class Meta(PlanRow.Meta):
        indexes = [models.Index(fields=["user", "due_date"])]

    def __str__(self) -> str:
        return self.title


class Routine(BaseModel, ChangeSeqModel):
    """A version of the typical week of a checkpoint or a goal, in force from `effective_from`
    until the next one (R37), as `HabitConfigVersion` does with a habit's rules.

    It is always read and saved whole, so its lists live in one column:
    `[{id, habit, weekday, name, items: [{id, text}]}]`, weekdays being ISO 1 to 7. An item keeps
    its id from one version to the next, which is what its marks point at.
    """

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    checkpoint = models.ForeignKey(
        "vision.Checkpoint",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="routines",
    )
    goal = models.ForeignKey(
        "goals.Goal", null=True, blank=True, on_delete=models.CASCADE, related_name="routines"
    )
    effective_from = models.DateField()
    lists = models.JSONField(default=list)
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["effective_from"]
        constraints = [
            models.CheckConstraint(
                condition=Q(checkpoint__isnull=False, goal__isnull=True)
                | Q(checkpoint__isnull=True, goal__isnull=False),
                name="routine_has_one_owner",
            ),
            models.UniqueConstraint(
                fields=["checkpoint", "effective_from"],
                condition=Q(deleted_at__isnull=True, checkpoint__isnull=False),
                name="uniq_routine_checkpoint_from",
            ),
            models.UniqueConstraint(
                fields=["goal", "effective_from"],
                condition=Q(deleted_at__isnull=True, goal__isnull=False),
                name="uniq_routine_goal_from",
            ),
        ]

    def __str__(self) -> str:
        return f"Routine from {self.effective_from}"


class RoutineMark(BaseModel, ChangeSeqModel):
    """An item of a routine ticked on a day. It never logs the habit (R37)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    routine = models.ForeignKey(Routine, on_delete=models.CASCADE, related_name="marks")
    item = models.UUIDField()
    local_date = models.DateField()
    done = models.BooleanField(default=True)
    # The device time of the last tick or untick: the latest one wins (R13).
    ticked_at = models.DateTimeField()

    class Meta:
        ordering = ["local_date"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "item", "local_date"], name="uniq_routine_mark_item_day"
            )
        ]

    def __str__(self) -> str:
        return f"{self.item} on {self.local_date}"


class SavingsPlan(BaseModel, ChangeSeqModel):
    """How much to put aside for an objective measured in money, and by when (R36).

    Its amounts are in the currency of the objective. What it asks for each period is computed
    (`plans/savings.py`), never stored.
    """

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    objective = models.ForeignKey(
        "vision.Objective", on_delete=models.CASCADE, related_name="savings_plans"
    )
    name = models.CharField(max_length=40)
    total = models.BigIntegerField()
    starting_amount = models.BigIntegerField(default=0)
    first_day = models.DateField()
    deadline = models.DateField()
    frequency = models.CharField(max_length=8, choices=SavingsFrequency.choices)
    # An ISO weekday, or a day of the month from 1 to 31.
    day = models.PositiveSmallIntegerField()
    deleted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(starting_amount__gte=0, total__gt=models.F("starting_amount")),
                name="savings_plan_total_above_start",
            ),
            models.CheckConstraint(
                condition=Q(day__gte=1, day__lte=31), name="savings_plan_day_range"
            ),
        ]

    def __str__(self) -> str:
        return self.name


class SavingsMovement(BaseModel, ChangeSeqModel):
    """Money the user says they put aside, or took out when it is negative."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    plan = models.ForeignKey(SavingsPlan, on_delete=models.CASCADE, related_name="movements")
    amount = models.BigIntegerField()
    local_date = models.DateField()
    note = models.CharField(max_length=280, null=True, blank=True)
    # The device time on pushed rows, so the newest correction wins (R13).
    updated_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["local_date", "created_at"]
        indexes = [models.Index(fields=["plan", "local_date"])]
        constraints = [
            models.CheckConstraint(condition=~Q(amount=0), name="savings_movement_not_zero")
        ]

    def __str__(self) -> str:
        return f"{self.amount} on {self.local_date}"
