from datetime import date
from typing import Any

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from core.enums import (
    Currency,
    GoalHorizon,
    GoalStatus,
    LifeAreaKey,
    MetricDirection,
    MetricKind,
    MetricUnit,
    ProcessSource,
)
from core.time import local_today
from goals.models import Goal, GoalMetric, MetricReading
from goals.selectors.goals import quarter_of
from goals.services.closing import period_habit_ids
from goals.services.progress import closing_ends_on, expected_pct, reached_minimum, reached_target
from habits.serializers import MAX_QUANTITY


def _value(**kwargs: Any) -> serializers.IntegerField:
    kwargs.setdefault("min_value", 0)
    return serializers.IntegerField(max_value=MAX_QUANTITY, **kwargs)


class GoalMetricSerializer(serializers.ModelSerializer):
    goal = serializers.UUIDField(source="goal_id", read_only=True)
    habit = serializers.UUIDField(source="habit_id", allow_null=True)
    start_value = _value(allow_null=True)
    minimum = _value()
    target = _value()
    current_value = _value(allow_null=True)
    progress_pct = serializers.DecimalField(max_digits=5, decimal_places=2, coerce_to_string=False)
    reached_minimum = serializers.SerializerMethodField()
    reached_target = serializers.SerializerMethodField()

    class Meta:
        model = GoalMetric
        fields = [
            "id",
            "goal",
            "title",
            "kind",
            "process_source",
            "habit",
            "unit",
            "currency",
            "direction",
            "start_value",
            "minimum",
            "target",
            "current_value",
            "progress_pct",
            "reached_minimum",
            "reached_target",
            "sort_order",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_reached_minimum(self, obj: GoalMetric) -> bool:
        return reached_minimum(obj)

    def get_reached_target(self, obj: GoalMetric) -> bool:
        return reached_target(obj)


class MetricReadingSerializer(serializers.ModelSerializer):
    metric = serializers.UUIDField(source="metric_id", read_only=True)
    value = _value()

    class Meta:
        model = MetricReading
        fields = [
            "id",
            "metric",
            "local_date",
            "value",
            "note",
            "is_start",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class MetricDayValueSerializer(serializers.Serializer):
    """The value of a computed metric at the end of a day."""

    local_date = serializers.DateField()
    value = _value()


class ReadingInputSerializer(serializers.Serializer):
    local_date = serializers.DateField()
    value = _value()
    note = serializers.CharField(max_length=280, required=False, allow_null=True, allow_blank=True)


class MetricReadingSyncSerializer(serializers.Serializer):
    """An outcome metric reading pushed through `/sync/push` (flow 20)."""

    id = serializers.UUIDField()
    metric = serializers.UUIDField()
    local_date = serializers.DateField()
    value = _value()
    note = serializers.CharField(max_length=280, required=False, allow_null=True, allow_blank=True)
    updated_at = serializers.DateTimeField()


class GoalArchiveSerializer(serializers.Serializer):
    habits = serializers.ListField(child=serializers.UUIDField(), required=False, max_length=50)


class SubgoalSerializer(serializers.ModelSerializer):
    category = serializers.SerializerMethodField()
    progress_pct = serializers.DecimalField(max_digits=5, decimal_places=2, coerce_to_string=False)
    expected_pct = serializers.SerializerMethodField()
    closing_ends_on = serializers.SerializerMethodField()
    metrics = serializers.SerializerMethodField()
    habits = serializers.SerializerMethodField()
    period_habits = serializers.SerializerMethodField()

    class Meta:
        model = Goal
        fields = [
            "id",
            "category",
            "title",
            "why",
            "verification",
            "notes",
            "first_day",
            "deadline",
            "closing_ends_on",
            "status",
            "progress_pct",
            "expected_pct",
            "coins",
            "closed_at",
            "metrics",
            "habits",
            "period_habits",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_category(self, obj: Goal) -> str | None:
        return obj.category.key if obj.category_id else None  # type: ignore[union-attr]

    @extend_schema_field(
        serializers.DecimalField(max_digits=5, decimal_places=2, coerce_to_string=False)
    )
    def get_expected_pct(self, obj: Goal) -> Any:
        return expected_pct(obj, local_today(obj.user))

    def get_closing_ends_on(self, obj: Goal) -> date:
        return closing_ends_on(obj)

    @extend_schema_field(GoalMetricSerializer(many=True))
    def get_metrics(self, obj: Goal) -> list[dict]:
        rows = getattr(obj, "live_metrics", None)
        if rows is None:
            rows = list(obj.metrics.filter(deleted_at__isnull=True))
        return list(GoalMetricSerializer(rows, many=True).data)

    @extend_schema_field(serializers.ListField(child=serializers.UUIDField()))
    def get_habits(self, obj: Goal) -> list[str]:
        rows = getattr(obj, "live_habits", None)
        if rows is None:
            rows = list(obj.habits.filter(deleted_at__isnull=True))
        return [str(h.id) for h in rows]

    @extend_schema_field(serializers.ListField(child=serializers.UUIDField()))
    def get_period_habits(self, obj: Goal) -> list[str]:
        if obj.status == GoalStatus.ACTIVE:
            return self.get_habits(obj)
        return [str(habit) for habit in period_habit_ids(obj)]


class GoalRefSerializer(serializers.Serializer):
    """An objective or a goal named in another one."""

    id = serializers.UUIDField()
    title = serializers.CharField()


class GoalQuarterSerializer(serializers.Serializer):
    """What a month or a week is for in its quarter (R34)."""

    period_start = serializers.DateField()
    goal = serializers.UUIDField(allow_null=True)
    checkpoint = serializers.UUIDField(allow_null=True)
    title = serializers.CharField(allow_null=True)
    expected_value = serializers.IntegerField(allow_null=True)
    unit = serializers.ChoiceField(choices=MetricUnit.choices, allow_null=True)
    currency = serializers.ChoiceField(choices=Currency.choices, allow_null=True)


class GoalSerializer(SubgoalSerializer):
    area = serializers.SerializerMethodField()
    parent = serializers.UUIDField(source="parent_id", allow_null=True)  # type: ignore[assignment]
    parent_title = serializers.SerializerMethodField()
    checkpoint = serializers.UUIDField(source="checkpoint_id", allow_null=True)
    objective = serializers.SerializerMethodField()
    quarter = serializers.SerializerMethodField()
    rescheduled_to = serializers.UUIDField(source="rescheduled_to_id", allow_null=True)
    subgoals = serializers.SerializerMethodField()

    class Meta(SubgoalSerializer.Meta):
        fields = [
            "id",
            "horizon",
            "period_start",
            "period_end",
            "area",
            "category",
            "parent",
            "parent_title",
            "checkpoint",
            "objective",
            "quarter",
            "title",
            "why",
            "verification",
            "notes",
            "first_day",
            "deadline",
            "closing_ends_on",
            "status",
            "progress_pct",
            "expected_pct",
            "coins",
            "closed_at",
            "rescheduled_to",
            "metrics",
            "habits",
            "period_habits",
            "subgoals",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_area(self, obj: Goal) -> str:
        return str(obj.area.key)

    def get_parent_title(self, obj: Goal) -> str | None:
        return obj.parent.title if obj.parent is not None else None

    @extend_schema_field(GoalRefSerializer(allow_null=True))
    def get_objective(self, obj: Goal) -> dict | None:
        found = obj.objective
        if found is None or found.deleted_at is not None:
            return None
        return dict(GoalRefSerializer(found).data)

    @extend_schema_field(GoalQuarterSerializer(allow_null=True))
    def get_quarter(self, obj: Goal) -> dict | None:
        found = quarter_of(obj)
        return dict(GoalQuarterSerializer(found).data) if found is not None else None

    @extend_schema_field(SubgoalSerializer(many=True))
    def get_subgoals(self, obj: Goal) -> list[dict]:
        rows = getattr(obj, "live_subgoals", None)
        if rows is None:
            rows = list(obj.subgoals.live())
        return list(SubgoalSerializer(rows, many=True).data)


class GoalSyncSerializer(serializers.ModelSerializer):
    """A goal or sub-goal pulled by `/sync/pull`, flat (its metrics are pulled apart)."""

    area = serializers.SerializerMethodField()
    category = serializers.SerializerMethodField()
    parent = serializers.UUIDField(source="parent_id", allow_null=True)  # type: ignore[assignment]
    subgoal_of = serializers.UUIDField(source="subgoal_of_id", allow_null=True)
    checkpoint = serializers.UUIDField(source="checkpoint_id", allow_null=True)
    rescheduled_to = serializers.UUIDField(source="rescheduled_to_id", allow_null=True)
    progress_pct = serializers.DecimalField(max_digits=5, decimal_places=2, coerce_to_string=False)

    class Meta:
        model = Goal
        fields = [
            "id",
            "horizon",
            "period_start",
            "period_end",
            "area",
            "category",
            "parent",
            "checkpoint",
            "subgoal_of",
            "title",
            "why",
            "verification",
            "notes",
            "first_day",
            "deadline",
            "status",
            "progress_pct",
            "coins",
            "closed_at",
            "rescheduled_to",
            "sort_order",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_area(self, obj: Goal) -> str:
        return str(obj.area.key)

    def get_category(self, obj: Goal) -> str | None:
        return obj.category.key if obj.category_id else None  # type: ignore[union-attr]


class MetricInputSerializer(serializers.Serializer):
    title = serializers.CharField(min_length=1, max_length=80)
    kind = serializers.ChoiceField(choices=MetricKind.choices)
    process_source = serializers.ChoiceField(
        choices=ProcessSource.choices, allow_null=True, required=False
    )
    habit = serializers.UUIDField(allow_null=True, required=False)
    unit = serializers.ChoiceField(choices=MetricUnit.choices, allow_null=True, required=False)
    currency = serializers.ChoiceField(choices=Currency.choices, allow_null=True, required=False)
    direction = serializers.ChoiceField(choices=MetricDirection.choices, required=False)
    start_value = _value(allow_null=True, required=False)
    minimum = _value()
    target = _value()


class MetricUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(min_length=1, max_length=80, required=False)
    habit = serializers.UUIDField(allow_null=True, required=False)
    unit = serializers.ChoiceField(choices=MetricUnit.choices, required=False)
    currency = serializers.ChoiceField(choices=Currency.choices, allow_null=True, required=False)
    direction = serializers.ChoiceField(choices=MetricDirection.choices, required=False)
    start_value = _value(allow_null=True, required=False)
    minimum = _value(required=False)
    target = _value(required=False)
    updated_at = serializers.DateTimeField(required=False, write_only=True)


class RescheduledSubgoalSerializer(serializers.Serializer):
    category = serializers.CharField(max_length=60)
    title = serializers.CharField(min_length=3, max_length=80)
    why = serializers.CharField(min_length=1, max_length=500)
    verification = serializers.CharField(min_length=1, max_length=500)
    notes = serializers.CharField(
        max_length=2000, required=False, allow_null=True, allow_blank=True
    )
    deadline = serializers.DateField(required=False)
    metrics = MetricInputSerializer(many=True, min_length=1, max_length=5)  # type: ignore[call-arg]
    habits = serializers.ListField(child=serializers.UUIDField(), required=False, max_length=50)


class GoalCreateSerializer(serializers.Serializer):
    horizon = serializers.ChoiceField(choices=GoalHorizon.choices, required=False, allow_null=True)
    period_start = serializers.DateField(required=False, allow_null=True)
    area = serializers.ChoiceField(choices=LifeAreaKey.choices, required=False, allow_null=True)
    parent = serializers.UUIDField(required=False, allow_null=True)  # type: ignore[assignment]
    subgoal_of = serializers.UUIDField(required=False, allow_null=True)
    checkpoint = serializers.UUIDField(required=False, allow_null=True)
    objective = serializers.UUIDField(required=False, allow_null=True)
    rescheduled_from = serializers.UUIDField(required=False, allow_null=True)
    category = serializers.CharField(max_length=60, required=False, allow_null=True)
    title = serializers.CharField(min_length=3, max_length=80)
    why = serializers.CharField(min_length=1, max_length=500)
    verification = serializers.CharField(min_length=1, max_length=500)
    notes = serializers.CharField(
        max_length=2000, required=False, allow_null=True, allow_blank=True
    )
    deadline = serializers.DateField(required=False)
    metrics = MetricInputSerializer(many=True, min_length=1, max_length=5)  # type: ignore[call-arg]
    habits = serializers.ListField(child=serializers.UUIDField(), required=False, max_length=50)
    subgoals = RescheduledSubgoalSerializer(many=True, required=False, max_length=5)  # type: ignore[call-arg]


class GoalUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(min_length=3, max_length=80, required=False)
    why = serializers.CharField(min_length=1, max_length=500, required=False)
    verification = serializers.CharField(min_length=1, max_length=500, required=False)
    notes = serializers.CharField(
        max_length=2000, required=False, allow_null=True, allow_blank=True
    )
    deadline = serializers.DateField(required=False)
    category = serializers.CharField(max_length=60, required=False, allow_null=True)
    objective = serializers.UUIDField(required=False, allow_null=True)
    updated_at = serializers.DateTimeField(required=False, write_only=True)


class GoalLockSerializer(serializers.Serializer):
    horizon = serializers.ChoiceField(choices=GoalHorizon.choices)
    price = serializers.IntegerField(source="uncovered_amount")
    goal = serializers.UUIDField(source="goal_id")
    created_at = serializers.DateTimeField()
