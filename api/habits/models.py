from datetime import date

from django.conf import settings
from django.contrib.postgres.fields import ArrayField
from django.db import models

from core.enums import (
    Currency,
    Frequency,
    HabitKind,
    HorizonBonus,
    HorizonResult,
    LinkType,
    MeasureUnit,
    Moment,
    MonthlyMode,
    RecurrenceEnd,
    StreakHorizon,
)
from core.models import BaseModel, ChangeSeqModel
from habits.schedule import Schedule


class HabitStatus(models.TextChoices):
    ACTIVE = "active", "active"
    ARCHIVED = "archived", "archived"


class HabitQuerySet(models.QuerySet["Habit"]):
    def live(self) -> "HabitQuerySet":
        return self.filter(deleted_at__isnull=True)


RULE_FIELDS = (
    "minimum",
    "target",
    "serving",
    "frequency",
    "schedule_days",
    "times_per_period",
    "monthly_mode",
    "nth_week",
    "month_days",
    "follows_calendar",
)


class RuleFieldsMixin(models.Model):
    """The fields a period is judged by; changes apply from the next period (R6)."""

    minimum = models.BigIntegerField()
    target = models.BigIntegerField()
    serving = models.BigIntegerField(null=True, blank=True)
    frequency = models.CharField(max_length=10, choices=Frequency.choices)
    schedule_days = ArrayField(models.PositiveSmallIntegerField(), null=True, blank=True)
    times_per_period = models.PositiveSmallIntegerField(null=True, blank=True)
    monthly_mode = models.CharField(
        max_length=12, choices=MonthlyMode.choices, null=True, blank=True
    )
    nth_week = models.PositiveSmallIntegerField(null=True, blank=True)
    month_days = ArrayField(models.PositiveSmallIntegerField(), null=True, blank=True)
    # Due on the days its series has an event (R14): `daily`, without chosen days.
    follows_calendar = models.BooleanField(default=False)

    class Meta:
        abstract = True

    def rule_values(self) -> dict:
        return {name: getattr(self, name) for name in RULE_FIELDS}


class Habit(BaseModel, ChangeSeqModel, RuleFieldsMixin):
    """A habit in the tree (ADR 0019, ADR 0020); its rule fields govern the current period."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="habits"
    )
    subcategory = models.ForeignKey(
        "categories.Subcategory", on_delete=models.RESTRICT, related_name="habits"
    )
    label = models.ForeignKey(
        "categories.Label",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="habits",
    )
    kind = models.CharField(max_length=8, choices=HabitKind.choices)
    title = models.CharField(max_length=60)
    title_key = models.CharField(max_length=60)
    description = models.CharField(max_length=280, null=True, blank=True)
    goal = models.ForeignKey(
        "goals.Goal", null=True, blank=True, on_delete=models.SET_NULL, related_name="habits"
    )
    # An open checkpoint of the vision, exclusive with `goal` (R34).
    checkpoint = models.ForeignKey(
        "vision.Checkpoint", null=True, blank=True, on_delete=models.SET_NULL, related_name="habits"
    )
    link_type = models.CharField(max_length=8, choices=LinkType.choices, default=LinkType.FREE)
    calendar_series_id = models.UUIDField(null=True, blank=True)
    calendar_link_broken = models.BooleanField(default=False)
    # When the series last started to count: what had already ended by then makes no day due.
    calendar_linked_at = models.DateTimeField(null=True, blank=True)
    unit = models.CharField(max_length=16, choices=MeasureUnit.choices)
    currency = models.CharField(max_length=3, choices=Currency.choices, null=True, blank=True)
    extra_unit = models.CharField(max_length=16, choices=MeasureUnit.choices, null=True, blank=True)
    repeatable = models.BooleanField(default=False)
    moments = ArrayField(
        models.CharField(max_length=10, choices=Moment.choices), null=True, blank=True
    )
    recurrence_end = models.CharField(
        max_length=12, choices=RecurrenceEnd.choices, default=RecurrenceEnd.NEVER
    )
    end_date = models.DateField(null=True, blank=True)
    end_count = models.PositiveSmallIntegerField(null=True, blank=True)
    start_date = models.DateField()
    horizon_days = models.PositiveSmallIntegerField(null=True, blank=True)
    status = models.CharField(max_length=8, choices=HabitStatus.choices, default=HabitStatus.ACTIVE)
    archived_at = models.DateTimeField(null=True, blank=True)
    # Cached streak of the habit's own horizon (HabitStreak keeps every horizon).
    current_streak = models.PositiveIntegerField(default=0)
    best_streak = models.PositiveIntegerField(default=0)
    config_effective_from = models.DateField()
    sort_order = models.IntegerField(default=0)
    deleted_at = models.DateTimeField(null=True, blank=True)

    objects = HabitQuerySet.as_manager()

    class Meta:
        ordering = ["sort_order", "created_at"]
        indexes = [models.Index(fields=["user", "status"])]
        constraints = [
            models.UniqueConstraint(
                "user",
                "subcategory",
                "title_key",
                condition=models.Q(deleted_at__isnull=True),
                name="uniq_live_habit_title",
            ),
            models.UniqueConstraint(
                "calendar_series_id",
                condition=models.Q(
                    deleted_at__isnull=True,
                    status="active",
                    link_type="calendar",
                    calendar_series_id__isnull=False,
                ),
                name="uniq_active_habit_series",
            ),
        ]

    def __str__(self) -> str:
        return self.title

    @property
    def is_session_tracked(self) -> bool:
        """Calendar habits get their time from focus sessions (R16)."""
        return self.link_type == LinkType.CALENDAR

    @property
    def is_archived(self) -> bool:
        return self.status == HabitStatus.ARCHIVED

    def schedule(
        self,
        rules: RuleFieldsMixin | None = None,
        start: date | None = None,
        due_days: frozenset[date] | None = None,
    ) -> Schedule:
        """The due pattern of `rules` (a configuration version, or the habit itself);
        `due_days` are the event days of rules that follow the calendar."""
        rules = rules or self
        return Schedule(
            frequency=rules.frequency,
            start_date=start or self.start_date,
            week_start_day=self.user.weeks,
            schedule_days=tuple(rules.schedule_days or ()),
            times_per_period=rules.times_per_period,
            monthly_mode=rules.monthly_mode,
            nth_week=rules.nth_week,
            month_days=tuple(rules.month_days or ()),
            recurrence_end=self.recurrence_end,
            end_date=self.end_date,
            end_count=self.end_count,
            due_days=due_days,
        )


class HabitConfigVersion(BaseModel, RuleFieldsMixin):
    """Rule fields in force from `effective_from` (R6)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    habit = models.ForeignKey(Habit, on_delete=models.CASCADE, related_name="config_versions")
    effective_from = models.DateField()

    class Meta:
        ordering = ["effective_from"]
        constraints = [
            models.UniqueConstraint(
                fields=["habit", "effective_from"], name="uniq_habit_config_from"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.habit_id} from {self.effective_from}"


class HabitArchivedRange(BaseModel):
    """Local days an archived habit is frozen (ADR 0019 section 5).

    The range starts on `starts_on` (the local day of the archive) and ends
    before `ends_on` (the local day of the unarchive); `ends_on` is null while
    the habit stays archived. Periods touching a range are never evaluated, so
    streaks resume where they stopped. Internal bookkeeping: not serialized
    and not pulled by sync, but exported (api/docs/architecture.md, "Archived
    habits").
    """

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    habit = models.ForeignKey(Habit, on_delete=models.CASCADE, related_name="archived_ranges")
    starts_on = models.DateField()
    ends_on = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["starts_on"]
        constraints = [
            models.UniqueConstraint(
                fields=["habit"],
                condition=models.Q(ends_on__isnull=True),
                name="uniq_open_habit_archived_range",
            ),
            models.CheckConstraint(
                condition=models.Q(ends_on__isnull=True)
                | models.Q(ends_on__gt=models.F("starts_on")),
                name="habit_archived_range_not_empty",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.habit_id} {self.starts_on} to {self.ends_on or 'now'}"


class HabitCalendarDay(BaseModel):
    """Whether a closed day of a calendar habit was due (R14).

    Written when the day closes, with the events the app knew then; never
    changed afterwards, so moving or deleting an event, or the calendar cache
    dropping it after 30 days, changes no past result. The one exception turns a day
    that was not due into a due one: a session started before its event went, closed or
    sent later (`HabitLostBlock`). An open day gets its row (`closed` false) as soon as
    it pays: it stays due without its event while it still pays. Internal
    bookkeeping: not serialized and not pulled by sync, but exported.
    """

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    habit = models.ForeignKey(Habit, on_delete=models.CASCADE, related_name="calendar_days")
    date = models.DateField()
    due = models.BooleanField()
    closed = models.BooleanField(default=True)

    class Meta:
        ordering = ["date"]
        constraints = [
            models.UniqueConstraint(fields=["habit", "date"], name="uniq_habit_calendar_day"),
        ]

    def __str__(self) -> str:
        return f"{self.habit_id} {self.date} {'due' if self.due else 'not due'}"


class HabitLostBlock(BaseModel):
    """A block of a calendar habit that had started and is no longer in its calendar (R14).

    A session may end, or reach the server, after its event was deleted or moved:
    the block answers for it when the session started before `lost_at`, the moment
    the server learned of the change. Only times, never the title; purged with the
    window of the calendar cache. Not serialized and not pulled, but exported.
    """

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    habit = models.ForeignKey(Habit, on_delete=models.CASCADE, related_name="lost_blocks")
    start_at = models.DateTimeField()
    end_at = models.DateTimeField()
    lost_at = models.DateTimeField()

    class Meta:
        ordering = ["start_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["habit", "start_at", "end_at"], name="uniq_habit_lost_block"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.habit_id} {self.start_at} lost {self.lost_at}"


class HabitHorizon(BaseModel, ChangeSeqModel):
    """The implementation horizon of a habit (ADR 0019 section 5): 7, 30 or 90
    days, or the period of the goal it is linked to (`goal`)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    habit = models.ForeignKey(Habit, on_delete=models.CASCADE, related_name="horizons")
    goal = models.ForeignKey(
        "goals.Goal", null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    start_date = models.DateField()
    end_date = models.DateField()
    result = models.CharField(
        max_length=8, choices=HorizonResult.choices, default=HorizonResult.OPEN
    )
    compliance_pct = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    archive_offered_at = models.DateTimeField(null=True, blank=True)
    bonus = models.CharField(max_length=6, choices=HorizonBonus.choices, null=True, blank=True)

    class Meta:
        ordering = ["start_date"]
        constraints = [
            models.UniqueConstraint(fields=["habit", "start_date"], name="uniq_habit_horizon"),
        ]

    def __str__(self) -> str:
        return f"{self.habit_id} {self.start_date} to {self.end_date}"


class HabitStreak(BaseModel):
    """Streak of one horizon, in units of the horizon (ADR 0019 section 4)."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    habit = models.ForeignKey(Habit, on_delete=models.CASCADE, related_name="streaks")
    horizon = models.CharField(max_length=8, choices=StreakHorizon.choices)
    current = models.PositiveIntegerField(default=0)
    best = models.PositiveIntegerField(default=0)
    started_on = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.UniqueConstraint(fields=["habit", "horizon"], name="uniq_habit_streak"),
        ]


class Reminder(BaseModel, ChangeSeqModel):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    habit = models.ForeignKey(Habit, on_delete=models.CASCADE, related_name="reminders")
    local_time = models.TimeField()
    days = ArrayField(models.PositiveSmallIntegerField(), null=True, blank=True)
    enabled = models.BooleanField(default=True)

    class Meta:
        ordering = ["local_time", "created_at"]
