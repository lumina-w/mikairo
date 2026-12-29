import uuid

from django.conf import settings
from django.db import models
from django.db.models import Q

from core.enums import EvaluationHorizon, MilestoneUnit, Moment, ResultState
from core.models import BaseModel, ChangeSeqModel


class LogSource(models.TextChoices):
    MANUAL = "manual", "manual"
    SERVING = "serving", "serving"
    STOPWATCH = "stopwatch", "stopwatch"


class HabitLogQuerySet(models.QuerySet["HabitLog"]):
    def live(self) -> "HabitLogQuerySet":
        return self.filter(is_deleted=False)


class HabitLog(ChangeSeqModel):
    """One log of a day (flow 08). `id` and `updated_at` come from the device (R13)."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    habit = models.ForeignKey("habits.Habit", on_delete=models.CASCADE, related_name="logs")
    local_date = models.DateField()
    value = models.BigIntegerField()
    extra_value = models.BigIntegerField(null=True, blank=True)
    moment = models.CharField(max_length=10, choices=Moment.choices, null=True, blank=True)
    source = models.CharField(max_length=10, choices=LogSource.choices)
    note = models.CharField(max_length=280, null=True, blank=True)
    client_created_at = models.DateTimeField()
    is_deleted = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField()

    objects = HabitLogQuerySet.as_manager()

    class Meta:
        indexes = [models.Index(fields=["user", "habit", "local_date"])]


class PeriodResult(BaseModel, ChangeSeqModel):
    """Evaluation of one closed period of one horizon (flow 10)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    habit = models.ForeignKey(
        "habits.Habit", on_delete=models.CASCADE, related_name="period_results"
    )
    config_version = models.ForeignKey(
        "habits.HabitConfigVersion", on_delete=models.RESTRICT, related_name="+"
    )
    horizon = models.CharField(max_length=8, choices=EvaluationHorizon.choices)
    # The horizon of the habit's own frequency: pays coins, takes freezes, drives milestones.
    is_primary = models.BooleanField()
    period_start = models.DateField()
    period_end = models.DateField()
    state = models.CharField(max_length=16, choices=ResultState.choices)
    total_value = models.BigIntegerField()
    due_occurrences = models.PositiveIntegerField()
    met_occurrences = models.PositiveIntegerField()
    target_occurrences = models.PositiveIntegerField()
    compliance_pct = models.DecimalField(max_digits=5, decimal_places=2)
    met_minimum = models.BooleanField()
    met_target = models.BooleanField()
    protected_by_freeze = models.BooleanField(default=False)
    streak_after = models.PositiveIntegerField(default=0)
    evaluated_at = models.DateTimeField()
    # The coins this period deserved when last settled (flow 19); null before the
    # first settlement. A capped penalty is not chased once settled.
    coins = models.IntegerField(null=True, blank=True)

    class Meta:
        ordering = ["period_start"]
        constraints = [
            models.UniqueConstraint(
                fields=["habit", "horizon", "period_start"], name="uniq_period_result"
            ),
        ]
        indexes = [models.Index(fields=["user", "period_end"])]


class Milestone(BaseModel, ChangeSeqModel):
    """R9: once per habit, unit, threshold and streak (flow 18: the unit follows the frequency)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    habit = models.ForeignKey("habits.Habit", on_delete=models.CASCADE, related_name="milestones")
    threshold = models.PositiveSmallIntegerField()
    threshold_unit = models.CharField(
        max_length=6, choices=MilestoneUnit.choices, default=MilestoneUnit.DAYS
    )
    streak_started_on = models.DateField()
    achieved_at = models.DateTimeField()
    seen_at = models.DateTimeField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-achieved_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["habit", "threshold_unit", "threshold", "streak_started_on"],
                name="uniq_milestone_per_streak",
            ),
        ]


class StopwatchStatus(models.TextChoices):
    RUNNING = "running", "running"
    PAUSED = "paused", "paused"
    STOPPED = "stopped", "stopped"
    DISCARDED = "discarded", "discarded"


OPEN_STOPWATCH = (StopwatchStatus.RUNNING, StopwatchStatus.PAUSED)
# A run confirms at most one day of minutes (R28).
STOPWATCH_MAX_MINUTES = 1440


class StopwatchRun(ChangeSeqModel):
    """Times a free habit measured in minutes (flow 09, R28). Instants come from the device."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    habit = models.ForeignKey(
        "habits.Habit", on_delete=models.CASCADE, related_name="stopwatch_runs"
    )
    local_date = models.DateField()
    started_at = models.DateTimeField()
    paused_at = models.DateTimeField(null=True, blank=True)
    paused_seconds = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=9, choices=StopwatchStatus.choices)
    stopped_at = models.DateTimeField(null=True, blank=True)
    measured_minutes = models.PositiveIntegerField(null=True, blank=True)
    confirmed_minutes = models.PositiveIntegerField(null=True, blank=True)
    log = models.OneToOneField(
        HabitLog, null=True, blank=True, on_delete=models.SET_NULL, related_name="stopwatch_run"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField()

    class Meta:
        indexes = [models.Index(fields=["user", "started_at"])]
        constraints = [
            models.UniqueConstraint(
                fields=["user"],
                condition=Q(status__in=["running", "paused"]),
                name="uniq_open_stopwatch_per_user",
            ),
        ]
