from typing import Any

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from core.enums import (
    Currency,
    GoalHorizon,
    LifeAreaKey,
    MetricDirection,
    MetricKind,
    MetricUnit,
    ProcessSource,
)
from goals.models import Goal, GoalMetric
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
            "sort_order",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class SubgoalSerializer(serializers.ModelSerializer):
    category = serializers.SerializerMethodField()
    progress_pct = serializers.DecimalField(max_digits=5, decimal_places=2, coerce_to_string=False)
    metrics = serializers.SerializerMethodField()
    habits = serializers.SerializerMethodField()

    class Meta:
        model = Goal
        fields = [
            "id",
            "category",
            "title",
            "why",
            "verification",
            "notes",
            "deadline",
            "status",
            "progress_pct",
            "metrics",
            "habits",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_category(self, obj: Goal) -> str | None:
        return obj.category.key if obj.category_id else None  # type: ignore[union-attr]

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


class GoalSerializer(SubgoalSerializer):
    area = serializers.SerializerMethodField()
    parent = serializers.UUIDField(source="parent_id", allow_null=True)  # type: ignore[assignment]
    subgoals = serializers.SerializerMethodField()

    class Meta(SubgoalSerializer.Meta):
        fields = [
            "id",
            "horizon",
            "period_start",
            "period_end",
            "area",
            "parent",
            "title",
            "why",
            "verification",
            "notes",
            "deadline",
            "status",
            "progress_pct",
            "metrics",
            "habits",
            "subgoals",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_area(self, obj: Goal) -> str:
        return str(obj.area.key)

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
            "subgoal_of",
            "title",
            "why",
            "verification",
            "notes",
            "deadline",
            "status",
            "progress_pct",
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


class GoalCreateSerializer(serializers.Serializer):
    horizon = serializers.ChoiceField(choices=GoalHorizon.choices, required=False, allow_null=True)
    period_start = serializers.DateField(required=False, allow_null=True)
    area = serializers.ChoiceField(choices=LifeAreaKey.choices, required=False, allow_null=True)
    parent = serializers.UUIDField(required=False, allow_null=True)  # type: ignore[assignment]
    subgoal_of = serializers.UUIDField(required=False, allow_null=True)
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


class GoalUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(min_length=3, max_length=80, required=False)
    why = serializers.CharField(min_length=1, max_length=500, required=False)
    verification = serializers.CharField(min_length=1, max_length=500, required=False)
    notes = serializers.CharField(
        max_length=2000, required=False, allow_null=True, allow_blank=True
    )
    deadline = serializers.DateField(required=False)
    category = serializers.CharField(max_length=60, required=False)
    updated_at = serializers.DateTimeField(required=False, write_only=True)


class GoalLockSerializer(serializers.Serializer):
    horizon = serializers.ChoiceField(choices=GoalHorizon.choices)
    price = serializers.IntegerField(source="uncovered_amount")
    goal = serializers.UUIDField(source="goal_id")
    created_at = serializers.DateTimeField()
