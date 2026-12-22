from datetime import date, datetime, timedelta

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from core.enums import Moment
from core.time import local_midnight
from habits.schedule import DAY
from habits.serializers import HabitConfigSerializer, quantity_field
from tracking.models import (
    STOPWATCH_MAX_MINUTES,
    HabitLog,
    LogSource,
    PeriodResult,
    StopwatchRun,
    StopwatchStatus,
)

FREEZE_WINDOW_SETTING = "STREAK_FREEZE_WINDOW_HOURS"


class HabitLogSerializer(serializers.ModelSerializer):
    habit = serializers.UUIDField(source="habit_id")
    value = quantity_field()
    extra_value = quantity_field(allow_null=True)
    moment = serializers.ChoiceField(choices=Moment.choices, allow_null=True)
    note = serializers.CharField(allow_null=True, max_length=280)

    class Meta:
        model = HabitLog
        fields = [
            "id",
            "habit",
            "local_date",
            "value",
            "extra_value",
            "moment",
            "source",
            "note",
            "client_created_at",
            "is_deleted",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class HabitLogCreateSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    habit = serializers.UUIDField()
    local_date = serializers.DateField()
    value = quantity_field()
    extra_value = quantity_field(allow_null=True, required=False)
    moment = serializers.ChoiceField(choices=Moment.choices, allow_null=True, required=False)
    source = serializers.ChoiceField(choices=LogSource.choices)  # type: ignore[assignment]
    note = serializers.CharField(allow_null=True, required=False, max_length=280, allow_blank=True)
    client_created_at = serializers.DateTimeField()
    updated_at = serializers.DateTimeField()


class HabitLogUpdateSerializer(serializers.Serializer):
    value = quantity_field(required=False)
    extra_value = quantity_field(allow_null=True, required=False)
    moment = serializers.ChoiceField(choices=Moment.choices, allow_null=True, required=False)
    note = serializers.CharField(allow_null=True, required=False, max_length=280, allow_blank=True)
    local_date = serializers.DateField(required=False)
    updated_at = serializers.DateTimeField(required=False, write_only=True)


class PeriodResultSerializer(serializers.ModelSerializer):
    habit = serializers.UUIDField(source="habit_id")
    total_value = quantity_field()
    due_occurrences = serializers.IntegerField(min_value=0)
    met_occurrences = serializers.IntegerField(min_value=0)
    target_occurrences = serializers.IntegerField(min_value=0)
    compliance_pct = serializers.DecimalField(
        max_digits=5, decimal_places=2, coerce_to_string=False, min_value=0, max_value=100
    )
    streak_after = serializers.IntegerField(min_value=0)
    freeze_deadline = serializers.SerializerMethodField()
    config = HabitConfigSerializer(source="config_version")

    class Meta:
        model = PeriodResult
        fields = [
            "id",
            "habit",
            "horizon",
            "is_primary",
            "period_start",
            "period_end",
            "state",
            "total_value",
            "due_occurrences",
            "met_occurrences",
            "target_occurrences",
            "compliance_pct",
            "met_minimum",
            "met_target",
            "protected_by_freeze",
            "streak_after",
            "freeze_deadline",
            "config",
            "evaluated_at",
            "updated_at",
        ]
        read_only_fields = fields

    @extend_schema_field(serializers.DateTimeField(allow_null=True))
    def get_freeze_deadline(self, obj: PeriodResult) -> datetime | None:
        """R19: last instant to protect a failed period; null when not applicable."""
        from django.conf import settings

        from tracking.services.evaluation import takes_freezes

        if (
            not obj.is_primary
            or obj.met_minimum
            or obj.protected_by_freeze
            or obj.horizon != DAY
            or not takes_freezes(obj.config_version)
        ):
            return None
        closed_at = local_midnight(obj.habit.user, obj.period_end + timedelta(days=1))
        return closed_at + timedelta(hours=getattr(settings, FREEZE_WINDOW_SETTING))


class FocusMinutesSerializer(serializers.Serializer):
    timer_minutes = serializers.IntegerField(min_value=0)
    manual_minutes = serializers.IntegerField(min_value=0)
    planned_minutes = serializers.IntegerField(min_value=0)


class StatsPointSerializer(serializers.Serializer):
    period_start = serializers.DateField()
    period_end = serializers.DateField()
    total_value = quantity_field()
    met_minimum = serializers.BooleanField()
    met_target = serializers.BooleanField()
    protected_by_freeze = serializers.BooleanField()
    is_open = serializers.BooleanField()
    extra_value = serializers.IntegerField(
        allow_null=True,
        min_value=0,
        help_text="Sum of the logs' extra unit in the period; null when the habit has no extra unit.",
    )


class HabitStatsSerializer(serializers.Serializer):
    habit = serializers.UUIDField()
    period = serializers.ChoiceField(
        choices=[("week", "week"), ("month", "month"), ("quarter", "quarter")]
    )
    range_start = serializers.DateField()
    range_end = serializers.DateField()
    periods_due = serializers.IntegerField(min_value=0)
    periods_met = serializers.IntegerField(min_value=0)
    periods_met_target = serializers.IntegerField(min_value=0)
    periods_protected = serializers.IntegerField(min_value=0)
    compliance_rate = serializers.FloatField(allow_null=True, min_value=0, max_value=1)
    total_value = quantity_field()
    average_per_period = serializers.FloatField(allow_null=True, min_value=0)
    focus = FocusMinutesSerializer(allow_null=True)
    current_streak = serializers.IntegerField(min_value=0)
    best_streak = serializers.IntegerField(min_value=0)
    series = StatsPointSerializer(many=True)


class StatsQuerySerializer(serializers.Serializer):
    period = serializers.ChoiceField(choices=["week", "month", "quarter"], default="week")
    anchor = serializers.DateField(required=False)


class DateRangeSerializer(serializers.Serializer):
    # `from` is a Python keyword, so the field is declared through vars().
    vars()["from"] = serializers.DateField(required=False)
    to = serializers.DateField(required=False)

    def __init__(self, *args, require: bool = False, max_days: int = 366, **kwargs):
        super().__init__(*args, **kwargs)
        self.require = require
        self.max_days = max_days

    def validate(self, attrs: dict) -> dict:
        start: date | None = attrs.get("from")
        end: date | None = attrs.get("to")
        if self.require and (start is None or end is None):
            raise serializers.ValidationError({"from": "Send both from and to."})
        if start and end:
            if end < start:
                raise serializers.ValidationError({"to": "Must be on or after from."})
            if (end - start).days > self.max_days:
                raise serializers.ValidationError({"to": f"At most {self.max_days} days apart."})
        return attrs


class StopwatchRunSerializer(serializers.ModelSerializer):
    habit = serializers.UUIDField(source="habit_id")
    paused_at = serializers.DateTimeField(allow_null=True)
    paused_seconds = serializers.IntegerField(min_value=0)
    stopped_at = serializers.DateTimeField(allow_null=True)
    measured_minutes = serializers.IntegerField(min_value=1, allow_null=True)
    confirmed_minutes = serializers.IntegerField(
        min_value=1, max_value=STOPWATCH_MAX_MINUTES, allow_null=True
    )
    log = serializers.UUIDField(source="log_id", allow_null=True)

    class Meta:
        model = StopwatchRun
        fields = [
            "id",
            "habit",
            "local_date",
            "started_at",
            "paused_at",
            "paused_seconds",
            "status",
            "stopped_at",
            "measured_minutes",
            "confirmed_minutes",
            "log",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class StopwatchRunCreateSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    habit = serializers.UUIDField()
    local_date = serializers.DateField()
    started_at = serializers.DateTimeField()
    updated_at = serializers.DateTimeField()


OPEN_STATUSES = [(StopwatchStatus.RUNNING, "running"), (StopwatchStatus.PAUSED, "paused")]


class StopwatchRunUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=OPEN_STATUSES, required=False)
    paused_at = serializers.DateTimeField(allow_null=True, required=False)
    paused_seconds = serializers.IntegerField(min_value=0, required=False)
    updated_at = serializers.DateTimeField(required=False, write_only=True)


class StopwatchStopSerializer(serializers.Serializer):
    stopped_at = serializers.DateTimeField()
    paused_seconds = serializers.IntegerField(min_value=0)
    confirmed_minutes = serializers.IntegerField(min_value=1, max_value=STOPWATCH_MAX_MINUTES)
    log_id = serializers.UUIDField()
    value = quantity_field(allow_null=True, required=False)
    moment = serializers.ChoiceField(choices=Moment.choices, allow_null=True, required=False)
    note = serializers.CharField(allow_null=True, required=False, max_length=280, allow_blank=True)


class StopwatchRunSyncSerializer(serializers.Serializer):
    """Full run state pushed through `/sync/push`; the stop fields go with `stopped`."""

    id = serializers.UUIDField()
    habit = serializers.UUIDField()
    local_date = serializers.DateField()
    started_at = serializers.DateTimeField()
    paused_at = serializers.DateTimeField(allow_null=True, required=False)
    paused_seconds = serializers.IntegerField(min_value=0)
    status = serializers.ChoiceField(choices=StopwatchStatus.choices)
    stopped_at = serializers.DateTimeField(allow_null=True, required=False)
    confirmed_minutes = serializers.IntegerField(
        min_value=1, max_value=STOPWATCH_MAX_MINUTES, allow_null=True, required=False
    )
    log_id = serializers.UUIDField(allow_null=True, required=False)
    value = quantity_field(allow_null=True, required=False)
    moment = serializers.ChoiceField(choices=Moment.choices, allow_null=True, required=False)
    note = serializers.CharField(allow_null=True, required=False, max_length=280, allow_blank=True)
    updated_at = serializers.DateTimeField()
