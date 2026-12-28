from datetime import date, datetime, time
from typing import Any

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from core.enums import (
    HORIZON_DAYS,
    Currency,
    Frequency,
    LinkType,
    MeasureUnit,
    Moment,
    MonthlyMode,
    RecurrenceEnd,
)
from habits.models import Habit, HabitConfigVersion, HabitHorizon, HabitStreak, Reminder

MAX_QUANTITY = 9007199254740991  # Number.MAX_SAFE_INTEGER, so clients keep exact integers


def quantity_field(**kwargs: Any) -> serializers.IntegerField:
    """Quantities: integers in the unit's base unit, never negative."""
    kwargs.setdefault("min_value", 0)
    return serializers.IntegerField(max_value=MAX_QUANTITY, **kwargs)


TIME_PATTERN = r"^([01][0-9]|2[0-3]):[0-5][0-9]$"


class IsoWeekdaysField(serializers.ListField):
    child = serializers.IntegerField(min_value=1, max_value=28)

    def __init__(self, **kwargs: Any) -> None:
        kwargs.setdefault("min_length", 1)
        kwargs.setdefault("max_length", 7)
        super().__init__(**kwargs)


class MonthDaysField(serializers.ListField):
    child = serializers.IntegerField(min_value=1, max_value=31)

    def __init__(self, **kwargs: Any) -> None:
        kwargs.setdefault("min_length", 1)
        kwargs.setdefault("max_length", 31)
        super().__init__(**kwargs)


class MomentsField(serializers.ListField):
    child = serializers.ChoiceField(choices=Moment.choices)

    def __init__(self, **kwargs: Any) -> None:
        kwargs.setdefault("min_length", 1)
        kwargs.setdefault("max_length", 3)
        super().__init__(**kwargs)

    def to_internal_value(self, data: Any) -> Any:
        values = super().to_internal_value(data)
        order = list(Moment.values)
        return sorted(set(values), key=order.index)


class HabitConfigSerializer(serializers.ModelSerializer):
    minimum = quantity_field()
    target = quantity_field()
    serving = quantity_field(allow_null=True, min_value=1)
    schedule_days = IsoWeekdaysField(allow_null=True)
    times_per_period = serializers.IntegerField(allow_null=True, min_value=1, max_value=28)
    nth_week = serializers.IntegerField(allow_null=True, min_value=1, max_value=5)
    month_days = MonthDaysField(allow_null=True)

    class Meta:
        model = HabitConfigVersion
        fields = [
            "minimum",
            "target",
            "serving",
            "frequency",
            "schedule_days",
            "times_per_period",
            "monthly_mode",
            "nth_week",
            "month_days",
            "effective_from",
        ]
        read_only_fields = fields


class HabitHorizonSerializer(serializers.ModelSerializer):
    goal = serializers.UUIDField(source="goal_id", allow_null=True)
    compliance_pct = serializers.DecimalField(
        max_digits=5, decimal_places=2, coerce_to_string=False, allow_null=True
    )

    class Meta:
        model = HabitHorizon
        fields = [
            "id",
            "goal",
            "start_date",
            "end_date",
            "result",
            "compliance_pct",
            "closed_at",
            "archive_offered_at",
        ]
        read_only_fields = fields


class HabitHorizonSyncSerializer(HabitHorizonSerializer):
    """A horizon pulled by `/sync/pull`, which needs its habit."""

    habit = serializers.UUIDField(source="habit_id", read_only=True)
    updated_at = serializers.DateTimeField(read_only=True)

    class Meta(HabitHorizonSerializer.Meta):
        fields = ["habit", *HabitHorizonSerializer.Meta.fields, "updated_at"]
        read_only_fields = fields


class HabitStreakSerializer(serializers.ModelSerializer):
    class Meta:
        model = HabitStreak
        fields = ["horizon", "current", "best", "started_on"]
        read_only_fields = fields


class CalendarSeriesRefSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()
    source_name = serializers.CharField()
    is_active = serializers.BooleanField()


STREAK_ORDER = ["day", "week", "month", "quarter"]


class HabitSerializer(serializers.ModelSerializer):
    subcategory = serializers.UUIDField(source="subcategory_id")
    label = serializers.UUIDField(source="label_id", allow_null=True)  # type: ignore[assignment]
    goal = serializers.UUIDField(source="goal_id", allow_null=True)
    checkpoint = serializers.UUIDField(source="checkpoint_id", allow_null=True)
    calendar_series = serializers.UUIDField(source="calendar_series_id", allow_null=True)
    calendar_series_detail = serializers.SerializerMethodField()
    minimum = quantity_field()
    target = quantity_field()
    serving = quantity_field(allow_null=True, min_value=1)
    moments = MomentsField(allow_null=True)
    schedule_days = IsoWeekdaysField(allow_null=True)
    times_per_period = serializers.IntegerField(allow_null=True, min_value=1, max_value=28)
    nth_week = serializers.IntegerField(allow_null=True, min_value=1, max_value=5)
    month_days = MonthDaysField(allow_null=True)
    end_count = serializers.IntegerField(allow_null=True, min_value=2, max_value=365)
    horizon_days = serializers.ChoiceField(choices=HORIZON_DAYS, allow_null=True)
    current_horizon = serializers.SerializerMethodField()
    streaks = serializers.SerializerMethodField()
    scheduled_config = serializers.SerializerMethodField()
    reminders_count = serializers.SerializerMethodField()

    class Meta:
        model = Habit
        fields = [
            "id",
            "subcategory",
            "kind",
            "label",
            "goal",
            "checkpoint",
            "title",
            "description",
            "link_type",
            "calendar_series",
            "calendar_series_detail",
            "calendar_link_broken",
            "unit",
            "currency",
            "extra_unit",
            "minimum",
            "target",
            "repeatable",
            "serving",
            "moments",
            "frequency",
            "schedule_days",
            "times_per_period",
            "monthly_mode",
            "nth_week",
            "month_days",
            "recurrence_end",
            "end_date",
            "end_count",
            "start_date",
            "horizon_days",
            "current_horizon",
            "streaks",
            "scheduled_config",
            "status",
            "archived_at",
            "sort_order",
            "reminders_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    @extend_schema_field(CalendarSeriesRefSerializer(allow_null=True))
    def get_calendar_series_detail(self, obj: Habit) -> dict | None:
        if obj.calendar_series_id is None:
            return None
        from integrations.models import CalendarEventSeries

        series = (
            CalendarEventSeries.objects.filter(id=obj.calendar_series_id, user_id=obj.user_id)
            .select_related("source")
            .first()
        )
        if series is None:
            return None
        return {
            "id": series.id,
            "title": series.title,
            "source_name": series.source.name,
            "is_active": series.is_active,
        }

    @extend_schema_field(HabitHorizonSerializer(allow_null=True))
    def get_current_horizon(self, obj: Habit) -> dict | None:
        horizons = getattr(obj, "recent_horizons", None)
        if horizons is None:
            horizons = list(obj.horizons.order_by("-start_date")[:2])
        today: date | None = self.context.get("today")
        current = next(
            (h for h in horizons if today is None or h.start_date <= today),
            horizons[-1] if horizons else None,
        )
        return HabitHorizonSerializer(current).data if current else None

    @extend_schema_field(HabitStreakSerializer(many=True))
    def get_streaks(self, obj: Habit) -> list[dict]:
        rows = getattr(obj, "all_streaks", None)
        if rows is None:
            rows = list(obj.streaks.all())
        rows = sorted(rows, key=lambda r: STREAK_ORDER.index(r.horizon))
        return list(HabitStreakSerializer(rows, many=True).data)

    @extend_schema_field(HabitConfigSerializer(allow_null=True))
    def get_scheduled_config(self, obj: Habit) -> dict | None:
        today: date | None = self.context.get("today")
        versions = getattr(obj, "future_versions", None)
        if versions is None:
            qs = obj.config_versions.all()
            versions = [v for v in qs if today is None or v.effective_from > today]
        pending = [v for v in versions if v.effective_from > obj.config_effective_from]
        return HabitConfigSerializer(pending[0]).data if pending else None

    def get_reminders_count(self, obj: Habit) -> int:
        count = getattr(obj, "reminders_total", None)
        return int(count) if count is not None else obj.reminders.count()


def _as_time(value: str) -> time:
    return datetime.strptime(value, "%H:%M").time()


class ReminderInputSerializer(serializers.Serializer):
    local_time = serializers.RegexField(TIME_PATTERN)
    days = IsoWeekdaysField(allow_null=True, required=False)
    enabled = serializers.BooleanField(default=True)

    def validate_local_time(self, value: str) -> time:
        return _as_time(value)

    def validate_days(self, value: list[int] | None) -> list[int] | None:
        return sorted(set(value)) if value else value


class _EditableFields(serializers.Serializer):
    label = serializers.UUIDField(allow_null=True, required=False)  # type: ignore[assignment]
    title = serializers.CharField(min_length=3, max_length=60, required=False)
    description = serializers.CharField(
        max_length=280, allow_null=True, required=False, allow_blank=True
    )
    calendar_series = serializers.UUIDField(allow_null=True, required=False)
    goal = serializers.UUIDField(allow_null=True, required=False)
    checkpoint = serializers.UUIDField(allow_null=True, required=False)
    extra_unit = serializers.ChoiceField(
        choices=MeasureUnit.choices, allow_null=True, required=False
    )
    minimum = quantity_field(required=False)
    target = quantity_field(required=False)
    moments = MomentsField(allow_null=True, required=False)
    frequency = serializers.ChoiceField(choices=Frequency.choices, required=False)
    schedule_days = IsoWeekdaysField(allow_null=True, required=False)
    times_per_period = serializers.IntegerField(
        allow_null=True, required=False, min_value=1, max_value=7
    )
    monthly_mode = serializers.ChoiceField(
        choices=MonthlyMode.choices, allow_null=True, required=False
    )
    nth_week = serializers.IntegerField(allow_null=True, required=False, min_value=1, max_value=5)
    month_days = MonthDaysField(allow_null=True, required=False)
    month_days_confirmed = serializers.BooleanField(required=False, default=False)
    recurrence_end = serializers.ChoiceField(choices=RecurrenceEnd.choices, required=False)
    end_date = serializers.DateField(allow_null=True, required=False)
    end_count = serializers.IntegerField(
        allow_null=True, required=False, min_value=2, max_value=365
    )
    horizon_days = serializers.ChoiceField(choices=HORIZON_DAYS, required=False)
    sort_order = serializers.IntegerField(required=False)


class HabitCreateSerializer(_EditableFields):
    subcategory = serializers.UUIDField()
    title = serializers.CharField(min_length=3, max_length=60)
    link_type = serializers.ChoiceField(choices=LinkType.choices)
    unit = serializers.ChoiceField(choices=MeasureUnit.choices)
    currency = serializers.ChoiceField(choices=Currency.choices, allow_null=True, required=False)
    minimum = quantity_field()
    target = quantity_field()
    repeatable = serializers.BooleanField(required=False, default=False)
    serving = quantity_field(allow_null=True, required=False, min_value=1)
    frequency = serializers.ChoiceField(choices=Frequency.choices)
    start = serializers.ChoiceField(choices=["today", "next_month"], required=False)
    reminders = ReminderInputSerializer(many=True, required=False, max_length=10)  # type: ignore[call-arg]


class HabitUpdateSerializer(_EditableFields):
    updated_at = serializers.DateTimeField(required=False, write_only=True)


class ReminderSerializer(serializers.ModelSerializer):
    habit = serializers.UUIDField(source="habit_id", read_only=True)
    local_time = serializers.SerializerMethodField()
    days = IsoWeekdaysField(allow_null=True, read_only=True)

    class Meta:
        model = Reminder
        fields = ["id", "habit", "local_time", "days", "enabled", "created_at", "updated_at"]
        read_only_fields = fields

    def get_local_time(self, obj: Reminder) -> str:
        return obj.local_time.strftime("%H:%M")


class ReminderUpdateSerializer(serializers.Serializer):
    local_time = serializers.RegexField(TIME_PATTERN, required=False)
    days = IsoWeekdaysField(allow_null=True, required=False)
    enabled = serializers.BooleanField(required=False)
    updated_at = serializers.DateTimeField(required=False, write_only=True)

    def validate_local_time(self, value: str) -> time:
        return _as_time(value)

    def validate_days(self, value: list[int] | None) -> list[int] | None:
        return sorted(set(value)) if value else value
