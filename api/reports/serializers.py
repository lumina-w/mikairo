from typing import Any

from rest_framework import serializers

from core.enums import Frequency, GoalHorizon, GoalStatus, HabitKind, MeasureUnit, Polarity
from reports.models import Report, ReportHorizon

RESULTS = ["approved_target", "approved", "failed"]
LINE_RESULTS = [*RESULTS, "not_evaluated"]
DAY_STATES = ["failed", "minimum", "partial", "target"]
GROUP_KINDS = ["polarity", "area", "category", "subcategory", "goal", "label"]

BIG = 9007199254740991


def _count(**kwargs: Any) -> serializers.IntegerField:
    return serializers.IntegerField(min_value=0, **kwargs)


def _pct(**kwargs: Any) -> serializers.FloatField:
    return serializers.FloatField(min_value=0, max_value=100, **kwargs)


class ReportFilterSerializer(serializers.Serializer):
    horizon = serializers.ChoiceField(choices=ReportHorizon.choices)


class GroupResultSerializer(serializers.Serializer):
    """R29: pooled occurrences of a group of habits."""

    result = serializers.ChoiceField(choices=RESULTS, allow_null=True)
    due = _count()
    met = _count()
    at_target = _count()
    required = _count()  # type: ignore[assignment]
    compliance_pct = _pct(allow_null=True)
    average_pct = _pct(allow_null=True)
    habits = _count()
    habits_approved = _count()
    habits_not_evaluated = _count()
    best_streak = _count()
    coins = serializers.IntegerField()
    freezes_used = _count()
    focused_minutes = _count()
    scheduled_minutes = _count()
    sessions = _count()
    items_planned = _count()
    items_done = _count()
    items_moved = _count()
    backlog_done = _count()


class ReportGroupSerializer(GroupResultSerializer):
    kind = serializers.ChoiceField(choices=GROUP_KINDS)
    key = serializers.CharField()


class ReportDaySerializer(serializers.Serializer):
    date = serializers.DateField()
    state = serializers.ChoiceField(choices=DAY_STATES)
    protected = serializers.BooleanField()


class ReportTimeSerializer(serializers.Serializer):
    focused_minutes = _count()
    scheduled_minutes = _count()


class ReportPlanSerializer(serializers.Serializer):
    sessions = _count()
    items_planned = _count()
    items_done = _count()
    items_moved = _count()
    backlog_done = _count()


class ReportTrendPointSerializer(serializers.Serializer):
    period_start = serializers.DateField()
    value = _count(max_value=BIG)


class ReportExtraSerializer(serializers.Serializer):
    unit = serializers.ChoiceField(choices=MeasureUnit.choices)
    total = _count(max_value=BIG)
    logs = _count()
    average_per_log = serializers.FloatField(min_value=0, allow_null=True)
    average_per_day = serializers.FloatField(min_value=0)
    trend = ReportTrendPointSerializer(many=True)
    pace_min_per_km = serializers.FloatField(min_value=0, allow_null=True)


class ReportHabitSerializer(serializers.Serializer):
    habit = serializers.UUIDField()
    title = serializers.CharField()
    kind = serializers.ChoiceField(choices=HabitKind.choices)
    polarity = serializers.ChoiceField(choices=Polarity.choices)
    unit = serializers.ChoiceField(choices=MeasureUnit.choices)
    frequency = serializers.ChoiceField(choices=Frequency.choices)
    area = serializers.CharField()
    category = serializers.CharField()
    subcategory = serializers.UUIDField()
    goal = serializers.UUIDField(allow_null=True)
    label = serializers.UUIDField(allow_null=True)  # type: ignore[assignment]
    source = serializers.ChoiceField(choices=["horizon", "days"], allow_null=True)  # type: ignore[assignment]
    result = serializers.ChoiceField(choices=LINE_RESULTS)
    due = _count()
    met = _count()
    at_target = _count()
    # Null in the reports stored before the field existed: they lack the key.
    required = _count(allow_null=True)  # type: ignore[assignment]
    compliance_pct = _pct(allow_null=True)
    total_value = _count(max_value=BIG)
    average_value = serializers.FloatField(min_value=0, allow_null=True)
    protected_by_freeze = serializers.BooleanField()
    days = ReportDaySerializer(many=True)
    best_streak = _count()
    coins = serializers.IntegerField()
    freezes_used = _count()
    time = ReportTimeSerializer(allow_null=True)
    plan = ReportPlanSerializer(allow_null=True)
    extra = ReportExtraSerializer(allow_null=True)


class ReportHeatmapDaySerializer(serializers.Serializer):
    date = serializers.DateField()
    due = _count()
    met = _count()
    level = serializers.IntegerField(min_value=0, max_value=4)


class ReportGoalSerializer(serializers.Serializer):
    goal = serializers.UUIDField()
    title = serializers.CharField()
    horizon = serializers.ChoiceField(choices=GoalHorizon.choices)
    period_start = serializers.DateField()
    period_end = serializers.DateField()
    subgoal_of = serializers.UUIDField(allow_null=True)
    area = serializers.CharField()
    category = serializers.CharField(allow_null=True)
    status = serializers.ChoiceField(choices=GoalStatus.choices)
    progress_pct = _pct()
    expected_pct = _pct()


class ReportCoinsSerializer(serializers.Serializer):
    earned = _count()
    freezes_used = _count()


class ReportWeekLinkSerializer(serializers.Serializer):
    period_start = serializers.DateField()
    period_end = serializers.DateField()
    week_number = serializers.IntegerField(min_value=1, max_value=53)


class ReportMonthLinkSerializer(serializers.Serializer):
    period_start = serializers.DateField()
    period_end = serializers.DateField()


class ReportQuarterLinkSerializer(serializers.Serializer):
    period_start = serializers.DateField()
    period_end = serializers.DateField()


class ReportBreakdownSerializer(serializers.Serializer):
    weeks = ReportWeekLinkSerializer(many=True)
    months = ReportMonthLinkSerializer(many=True)
    quarters = ReportQuarterLinkSerializer(many=True)


class ReportPayloadSerializer(serializers.Serializer):
    summary = GroupResultSerializer()
    habits = ReportHabitSerializer(many=True)
    groups = ReportGroupSerializer(many=True)
    heatmap = ReportHeatmapDaySerializer(many=True)
    goals = ReportGoalSerializer(many=True)
    coins = ReportCoinsSerializer()
    breakdown = ReportBreakdownSerializer()


class ReportSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(allow_null=True, read_only=True)
    in_progress = serializers.SerializerMethodField()
    payload = ReportPayloadSerializer()

    class Meta:
        model = Report
        fields = [
            "id",
            "horizon",
            "period_start",
            "period_end",
            "week_number",
            "in_progress",
            "payload",
            "generated_at",
            "read_at",
        ]
        read_only_fields = fields

    def get_in_progress(self, obj: Report) -> bool:
        return obj.pk is None


class ReportListItemSerializer(serializers.ModelSerializer):
    summary = GroupResultSerializer(source="payload.summary", read_only=True)

    class Meta:
        model = Report
        fields = [
            "id",
            "horizon",
            "period_start",
            "period_end",
            "week_number",
            "summary",
            "generated_at",
            "read_at",
        ]
        read_only_fields = fields
