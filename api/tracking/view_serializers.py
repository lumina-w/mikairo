"""Shapes of the aggregated views and of offline sync (contract: Today, Week, ...)."""

from typing import Any

from drf_spectacular.utils import PolymorphicProxySerializer, extend_schema_field
from rest_framework import serializers

from core.enums import (
    Currency,
    EvaluationHorizon,
    Frequency,
    HabitKind,
    LifeAreaKey,
    LinkType,
    MeasureUnit,
    ResultState,
)
from core.errors import ERROR_CODES
from focus.serializers import (
    FocusSessionSerializer,
    FocusSessionSyncSerializer,
    SessionPlanItemSerializer,
    SessionPlanItemSyncSerializer,
)
from goals.serializers import MetricReadingSerializer, MetricReadingSyncSerializer
from habits.models import HabitStatus
from habits.serializers import MomentsField, quantity_field
from integrations.serializers import CalendarEventInstanceSerializer
from plans.serializers import (
    RoutineMarkSerializer,
    RoutineMarkSyncSerializer,
    SavingsMovementSerializer,
    SavingsMovementSyncSerializer,
    TaskSerializer,
    TaskTickSyncSerializer,
    TodayContributionSerializer,
    TodayRoutineSerializer,
    TodaySavingSerializer,
    TodayTaskSerializer,
)
from tracking.serializers import (
    HabitLogCreateSerializer,
    HabitLogSerializer,
    StopwatchRunSerializer,
    StopwatchRunSyncSerializer,
)
from vision.serializers import (
    ObjectiveReadingSerializer,
    ObjectiveReadingSyncSerializer,
    TodayMeasureSerializer,
)

DAY_STATUSES = [
    "failed",
    "minimum",
    "partial",
    "target",
    "protected",
    "not_due",
    "pending",
    "logged",
    "empty",
]
TIMES_RESULTS = ["met", "missed", "open"]
PULL_ENTITIES = [
    "subcategory",
    "label",
    "vision",
    "objective",
    "checkpoint",
    "objective_review",
    "goal",
    "goal_metric",
    "metric_reading",
    "habit",
    "habit_horizon",
    "reminder",
    "habit_log",
    "focus_session",
    "focus_preset",
    "task_stage",
    "task",
    "routine",
    "routine_mark",
    "savings_plan",
    "savings_movement",
    "backlog_stage",
    "backlog_item",
    "session_plan_item",
    "stopwatch_run",
    "period_result",
    "milestone",
    "notification",
]
SYNC_ENTITIES = [
    "habit_log",
    "focus_session",
    "stopwatch_run",
    "session_plan_item",
    "metric_reading",
    "task",
    "routine_mark",
    "savings_movement",
    "objective_reading",
]


def amount(**kwargs: Any) -> serializers.IntegerField:
    return quantity_field(**kwargs)


class WeekInfoSerializer(serializers.Serializer):
    number = serializers.IntegerField(min_value=1, max_value=53)
    start = serializers.DateField()
    end = serializers.DateField()


class HabitSummarySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()
    kind = serializers.ChoiceField(choices=HabitKind.choices)
    subcategory = serializers.UUIDField()
    category = serializers.CharField(help_text="Key of the tree category.")
    area = serializers.ChoiceField(choices=LifeAreaKey.choices)
    label = serializers.UUIDField(allow_null=True)  # type: ignore[assignment]
    unit = serializers.ChoiceField(choices=MeasureUnit.choices)
    frequency = serializers.ChoiceField(choices=Frequency.choices)
    link_type = serializers.ChoiceField(choices=LinkType.choices)
    status = serializers.ChoiceField(choices=HabitStatus.choices)
    calendar_link_broken = serializers.BooleanField()


class TodayHabitSummarySerializer(HabitSummarySerializer):
    """The summary plus what the log sheet needs, so Today stands alone offline."""

    currency = serializers.ChoiceField(choices=Currency.choices, allow_null=True)
    extra_unit = serializers.ChoiceField(choices=MeasureUnit.choices, allow_null=True)
    repeatable = serializers.BooleanField()
    serving = quantity_field(allow_null=True, min_value=1)
    moments = MomentsField(allow_null=True)
    start_date = serializers.DateField(help_text="First day the habit accepts logs (R1).")
    times_per_period = serializers.IntegerField(
        allow_null=True,
        min_value=1,
        max_value=28,
        help_text="The times of a weekly or monthly habit, for its frequency in words.",
    )
    follows_calendar = serializers.BooleanField(
        help_text="Whether it is due on the days with an event of its series (R14)."
    )


class PeriodProgressSerializer(serializers.Serializer):
    horizon = serializers.ChoiceField(choices=EvaluationHorizon.choices)
    period_start = serializers.DateField()
    period_end = serializers.DateField()
    total_value = amount()
    minimum = amount()
    target = amount()
    due_occurrences = serializers.IntegerField(min_value=0)
    met_occurrences = serializers.IntegerField(min_value=0)
    met_minimum = serializers.BooleanField()
    met_target = serializers.BooleanField()
    at_risk = serializers.BooleanField()


class CalendarBlockSerializer(serializers.Serializer):
    instance = serializers.UUIDField()
    series = serializers.UUIDField()
    title = serializers.CharField()
    start_at = serializers.DateTimeField()
    end_at = serializers.DateTimeField()
    in_progress = serializers.BooleanField()
    habits = serializers.ListField(child=serializers.UUIDField())


class TodayProgressSerializer(serializers.Serializer):
    total_value = amount()
    logs_count = serializers.IntegerField(min_value=0)
    day_state = serializers.ChoiceField(choices=ResultState.choices, allow_null=True)
    focused_minutes = serializers.IntegerField(allow_null=True, min_value=0)


class StreakSerializer(serializers.Serializer):
    current = serializers.IntegerField(min_value=0)
    best = serializers.IntegerField(min_value=0)


class TodayHabitSerializer(serializers.Serializer):
    habit = TodayHabitSummarySerializer()
    is_due_today = serializers.BooleanField()
    priority = serializers.IntegerField(
        help_text=("Ascending sort key: linked block in progress first, then the other habits.")
    )
    period = PeriodProgressSerializer()
    today = TodayProgressSerializer()
    streak = StreakSerializer()
    calendar_block = CalendarBlockSerializer(allow_null=True)
    routine = TodayRoutineSerializer(allow_null=True)


class TodaySummarySerializer(serializers.Serializer):
    due = serializers.IntegerField(min_value=0)
    met = serializers.IntegerField(min_value=0)
    pending = serializers.IntegerField(min_value=0)
    at_risk = serializers.IntegerField(min_value=0)


class TodayWalletSerializer(serializers.Serializer):
    balance = serializers.IntegerField(min_value=0)
    available_freezes = serializers.IntegerField(min_value=0)


class WeekDaySerializer(serializers.Serializer):
    """One day of `Today.week_days`: the counts of the `GET /calendar/month` day."""

    date = serializers.DateField()
    due = serializers.IntegerField(min_value=0)
    met = serializers.IntegerField(min_value=0)
    completion_rate = serializers.FloatField(allow_null=True, min_value=0, max_value=1)


class TodaySerializer(serializers.Serializer):
    date = serializers.DateField()
    week = WeekInfoSerializer()
    week_days = WeekDaySerializer(many=True)
    summary = TodaySummarySerializer()
    wallet = TodayWalletSerializer()
    habits = TodayHabitSerializer(many=True)
    tasks = TodayTaskSerializer(many=True)
    contributions = TodayContributionSerializer(many=True)
    undated_tasks = TodayTaskSerializer(many=True)
    savings = TodaySavingSerializer(many=True)
    measures = TodayMeasureSerializer(many=True)
    calendar_blocks = CalendarBlockSerializer(many=True)
    unread_notifications = serializers.IntegerField(min_value=0)
    unseen_milestones = serializers.IntegerField(min_value=0)


class DayCellSerializer(serializers.Serializer):
    date = serializers.DateField()
    status = serializers.ChoiceField(choices=DAY_STATUSES)
    total_value = amount()
    logs_count = serializers.IntegerField(min_value=0)
    times_result = serializers.ChoiceField(
        choices=TIMES_RESULTS,
        allow_null=True,
        help_text="How a day of a counted form counts in the share of its day, never in a total.",
    )


class TrendCountsSerializer(serializers.Serializer):
    met = serializers.IntegerField(min_value=0)
    closed = serializers.IntegerField(
        min_value=0,
        help_text=(
            "Due days with a result, and the times asked for in each counted period that closed "
            "in it; a pending day is not one."
        ),
    )


class ClosedTimesSerializer(serializers.Serializer):
    met = serializers.IntegerField(min_value=0)
    closed = serializers.IntegerField(min_value=0)


class WeekTimesSerializer(serializers.Serializer):
    met = serializers.IntegerField(min_value=0)
    required = serializers.IntegerField(min_value=0)  # type: ignore[assignment]


class WeekCountersSerializer(serializers.Serializer):
    due_days = serializers.IntegerField(min_value=0)
    met_days = serializers.IntegerField(min_value=0)
    total_value = amount()
    met_minimum = serializers.BooleanField()
    met_target = serializers.BooleanField()
    times = WeekTimesSerializer()
    closed_times = ClosedTimesSerializer()


class WeekHabitSerializer(serializers.Serializer):
    habit = HabitSummarySerializer()
    occurs = serializers.BooleanField(
        help_text="A due day, a log, or times asked for in this week."
    )
    cells = DayCellSerializer(many=True, min_length=1, max_length=7)  # type: ignore[call-arg]
    counters = WeekCountersSerializer()


class WeekSerializer(serializers.Serializer):
    week = WeekInfoSerializer()
    days = serializers.ListField(child=serializers.DateField(), min_length=1, max_length=7)
    habits = WeekHabitSerializer(many=True)
    report_available = serializers.BooleanField()


class MonthDaySerializer(serializers.Serializer):
    date = serializers.DateField()
    due = serializers.IntegerField(min_value=0)
    met = serializers.IntegerField(min_value=0)
    partial = serializers.IntegerField(min_value=0)  # type: ignore[assignment]
    missed = serializers.IntegerField(min_value=0)
    relapse = serializers.IntegerField(min_value=0)
    protected = serializers.IntegerField(min_value=0)
    completion_rate = serializers.FloatField(allow_null=True, min_value=0, max_value=1)


class MonthWeekSerializer(serializers.Serializer):
    """How a habit goes in one week, only with the days of the month."""

    occurs = serializers.BooleanField(
        help_text="A due day, a log, or times asked for in these days."
    )
    due_days = serializers.IntegerField(min_value=0)
    met_days = serializers.IntegerField(min_value=0)
    times = WeekTimesSerializer()
    closed_times = ClosedTimesSerializer()


class MonthHabitSerializer(serializers.Serializer):
    habit = HabitSummarySerializer()
    occurs = serializers.BooleanField(
        help_text="A due day, a log, or times asked for in this month."
    )
    statuses = serializers.ListField(
        child=serializers.ChoiceField(choices=DAY_STATUSES),
        help_text="One status per day of the month, in the order of `days`.",
    )
    times_results = serializers.ListField(
        child=serializers.ChoiceField(choices=TIMES_RESULTS, allow_null=True),
        help_text="One result per day of the month, in the order of `statuses`.",
    )
    values = serializers.ListField(
        child=amount(),
        help_text="The amount logged on each day of the month, in the order of `statuses`.",
    )
    closed_times = ClosedTimesSerializer()
    weeks = MonthWeekSerializer(many=True)


class CalendarMonthSerializer(serializers.Serializer):
    year = serializers.IntegerField()
    month = serializers.IntegerField(min_value=1, max_value=12)
    days = MonthDaySerializer(many=True)
    weeks = WeekInfoSerializer(many=True)
    habits = MonthHabitSerializer(many=True)


class DateSpanSerializer(serializers.Serializer):
    start = serializers.DateField()
    end = serializers.DateField()


class TrendHabitSerializer(serializers.Serializer):
    habit = HabitSummarySerializer()
    counts = TrendCountsSerializer(many=True)
    comparison = TrendCountsSerializer()


class CalendarTrendSerializer(serializers.Serializer):
    periods = DateSpanSerializer(many=True)
    comparison = DateSpanSerializer()
    habits = TrendHabitSerializer(many=True)


class CalendarDayHabitSerializer(serializers.Serializer):
    habit = HabitSummarySerializer()
    status = serializers.ChoiceField(choices=DAY_STATUSES)
    total_value = amount()
    logs = HabitLogSerializer(many=True)
    sessions = FocusSessionSerializer(many=True)


class CalendarDaySerializer(serializers.Serializer):
    date = serializers.DateField()
    habits = CalendarDayHabitSerializer(many=True)
    events = CalendarEventInstanceSerializer(many=True)


class TodayQuerySerializer(serializers.Serializer):
    date = serializers.DateField(required=False)


class WeekQuerySerializer(serializers.Serializer):
    start = serializers.DateField(required=False)


class MonthQuerySerializer(serializers.Serializer):
    year = serializers.IntegerField(min_value=2020, max_value=2100)
    month = serializers.IntegerField(min_value=1, max_value=12)


class TrendQuerySerializer(serializers.Serializer):
    period = serializers.ChoiceField(choices=["week", "month"])
    date = serializers.DateField(required=False)


# ------------------------------------------------------------------------ sync


class SyncDeleteSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    updated_at = serializers.DateTimeField()


SYNC_DATA = PolymorphicProxySerializer(
    component_name="SyncOperationData",
    serializers=[
        HabitLogCreateSerializer,
        FocusSessionSyncSerializer,
        StopwatchRunSyncSerializer,
        SessionPlanItemSyncSerializer,
        MetricReadingSyncSerializer,
        TaskTickSyncSerializer,
        RoutineMarkSyncSerializer,
        SavingsMovementSyncSerializer,
        ObjectiveReadingSyncSerializer,
        SyncDeleteSerializer,
    ],
    resource_type_field_name=None,
)
# Components emitted by the logs and sessions endpoints, plus null.
SERVER_VERSION = {
    "oneOf": [
        {"$ref": "#/components/schemas/HabitLog"},
        {"$ref": "#/components/schemas/FocusSession"},
        {"$ref": "#/components/schemas/StopwatchRun"},
        {"$ref": "#/components/schemas/SessionPlanItem"},
        {"$ref": "#/components/schemas/MetricReading"},
        {"$ref": "#/components/schemas/Task"},
        {"$ref": "#/components/schemas/RoutineMark"},
        {"$ref": "#/components/schemas/SavingsMovement"},
        {"$ref": "#/components/schemas/ObjectiveReading"},
        {"type": "null"},
    ]
}


@extend_schema_field(SYNC_DATA)
class SyncDataField(serializers.DictField):
    pass


class SyncOperationSerializer(serializers.Serializer):
    entity = serializers.ChoiceField(choices=SYNC_ENTITIES)
    op = serializers.ChoiceField(choices=["upsert", "delete"])
    data = SyncDataField()  # type: ignore[assignment]


class SyncPushRequestSerializer(serializers.Serializer):
    """Operations are applied in order, each in its own transaction."""

    device_id = serializers.CharField(
        max_length=64, help_text="Opaque per-installation id, diagnostics only."
    )
    operations = SyncOperationSerializer(many=True, min_length=1, max_length=500)  # type: ignore[call-arg]


class SyncResultSerializer(serializers.Serializer):
    index = serializers.IntegerField(min_value=0)
    entity = serializers.ChoiceField(choices=SYNC_ENTITIES)
    id = serializers.UUIDField()
    status = serializers.ChoiceField(choices=["applied", "duplicate", "conflict", "rejected"])
    code = serializers.ChoiceField(choices=ERROR_CODES, allow_null=True)
    errors = serializers.DictField(allow_null=True)  # type: ignore[assignment]
    clock_skew = serializers.BooleanField()
    server_version = serializers.SerializerMethodField()

    @extend_schema_field(SERVER_VERSION)
    def get_server_version(self, obj: dict[str, Any]) -> dict[str, Any] | None:
        row = obj["server_version"]
        if row is None:
            return None
        if obj["entity"] == "habit_log":
            return HabitLogSerializer(row).data
        if obj["entity"] == "stopwatch_run":
            return StopwatchRunSerializer(row).data
        if obj["entity"] == "session_plan_item":
            return SessionPlanItemSerializer(row).data
        if obj["entity"] == "metric_reading":
            return MetricReadingSerializer(row).data
        if obj["entity"] == "task":
            return TaskSerializer(row).data
        if obj["entity"] == "routine_mark":
            return RoutineMarkSerializer(row).data
        if obj["entity"] == "objective_reading":
            return ObjectiveReadingSerializer(row).data
        if obj["entity"] == "savings_movement":
            return SavingsMovementSerializer(row).data
        return FocusSessionSerializer(row).data


class SyncPushResponseSerializer(serializers.Serializer):
    results = SyncResultSerializer(many=True)
    cursor = serializers.CharField()


class SyncChangeSerializer(serializers.Serializer):
    entity = serializers.ChoiceField(choices=PULL_ENTITIES)
    id = serializers.UUIDField()
    op = serializers.ChoiceField(choices=["upsert", "delete"])
    change_seq = serializers.IntegerField()
    data = serializers.DictField(  # type: ignore[assignment]
        allow_null=True,
        help_text="The resource as returned by its REST endpoint; null for deletes.",
    )


class SyncPullResponseSerializer(serializers.Serializer):
    changes = SyncChangeSerializer(many=True)
    next_cursor = serializers.CharField()
    has_more = serializers.BooleanField()


class SyncPullQuerySerializer(serializers.Serializer):
    cursor = serializers.CharField(required=False)
    limit = serializers.IntegerField(min_value=1, max_value=1000, default=500)
