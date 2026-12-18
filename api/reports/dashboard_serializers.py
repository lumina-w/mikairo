from rest_framework import serializers

from core.enums import Frequency, HabitKind, LifeAreaKey
from tracking.view_serializers import HabitSummarySerializer

PERIODS = ["week", "month", "quarter"]


def rate_field() -> serializers.FloatField:
    return serializers.FloatField(allow_null=True, min_value=0, max_value=1)


class DashboardQuerySerializer(serializers.Serializer):
    period = serializers.ChoiceField(choices=PERIODS, default="week")
    anchor = serializers.DateField(required=False)
    category = serializers.CharField(required=False, max_length=60)
    kind = serializers.ChoiceField(choices=HabitKind.choices, required=False)


class HeatmapQuerySerializer(serializers.Serializer):
    year = serializers.IntegerField(min_value=2020, max_value=2100)
    category = serializers.CharField(required=False, max_length=60)
    kind = serializers.ChoiceField(choices=HabitKind.choices, required=False)


class _Header(serializers.Serializer):
    period = serializers.ChoiceField(choices=PERIODS)
    range_start = serializers.DateField()
    range_end = serializers.DateField()


class LongestStreakSerializer(serializers.Serializer):
    habit = serializers.UUIDField()
    title = serializers.CharField()
    streak = serializers.IntegerField(min_value=0)
    frequency = serializers.ChoiceField(choices=Frequency.choices)


class DashboardSummarySerializer(_Header):
    compliance_rate = rate_field()
    periods_due = serializers.IntegerField(min_value=0)
    periods_met = serializers.IntegerField(min_value=0)
    periods_met_target = serializers.IntegerField(min_value=0)
    habits_active = serializers.IntegerField(min_value=0)
    habits_at_risk = serializers.IntegerField(min_value=0)
    longest_current_streak = LongestStreakSerializer(allow_null=True)
    coins_earned = serializers.IntegerField(min_value=0)
    coins_balance = serializers.IntegerField(min_value=0)
    focus_minutes = serializers.IntegerField(min_value=0)


class DashboardHabitRowSerializer(serializers.Serializer):
    habit = HabitSummarySerializer()
    compliance_rate = rate_field()
    periods_due = serializers.IntegerField(min_value=0)
    periods_met = serializers.IntegerField(min_value=0)
    periods_met_target = serializers.IntegerField(min_value=0)
    current_streak = serializers.IntegerField(min_value=0)
    at_risk = serializers.BooleanField()


class DashboardHabitsSerializer(_Header):
    habits = DashboardHabitRowSerializer(many=True)


class TreeCategoryFields(serializers.Serializer):
    category = serializers.CharField(help_text="Key of the tree category.")
    area = serializers.ChoiceField(choices=LifeAreaKey.choices)
    name_es = serializers.CharField()
    name_en = serializers.CharField()


class DashboardCategoryRowSerializer(TreeCategoryFields):
    compliance_rate = rate_field()
    periods_due = serializers.IntegerField(min_value=0)
    periods_met = serializers.IntegerField(min_value=0)


class DashboardCategoriesSerializer(_Header):
    """Compliance per category of the tree."""

    categories = DashboardCategoryRowSerializer(many=True)


class DashboardWeekRowSerializer(serializers.Serializer):
    week_start = serializers.DateField()
    week_number = serializers.IntegerField()
    compliance_rate = rate_field()
    periods_due = serializers.IntegerField(min_value=0)
    periods_met = serializers.IntegerField(min_value=0)


class DashboardTrendSerializer(_Header):
    weeks = DashboardWeekRowSerializer(many=True)


class HeatmapDaySerializer(serializers.Serializer):
    date = serializers.DateField()
    due = serializers.IntegerField(min_value=0)
    met = serializers.IntegerField(min_value=0)
    completion_rate = rate_field()
    level = serializers.IntegerField(min_value=0, max_value=4)


class DashboardHeatmapSerializer(serializers.Serializer):
    """`level` buckets completion_rate: 0 nothing due or 0, 1 < 0.25, 2 < 0.5, 3 < 1, 4 = 1."""

    year = serializers.IntegerField()
    days = HeatmapDaySerializer(many=True)


class MinutesSerializer(serializers.Serializer):
    planned_minutes = serializers.IntegerField(min_value=0)
    timer_minutes = serializers.IntegerField(min_value=0)
    manual_minutes = serializers.IntegerField(min_value=0)


class PlannedHabitSerializer(MinutesSerializer):
    habit = HabitSummarySerializer()


class DashboardPlannedSerializer(_Header):
    total = MinutesSerializer()
    habits = PlannedHabitSerializer(many=True)


class FocusHabitSerializer(serializers.Serializer):
    habit = HabitSummarySerializer()
    minutes = serializers.IntegerField(min_value=0)
    sessions = serializers.IntegerField(min_value=0)


class FocusCategorySerializer(TreeCategoryFields):
    minutes = serializers.IntegerField(min_value=0)


class DashboardFocusSerializer(_Header):
    by_habit = FocusHabitSerializer(many=True)
    by_category = FocusCategorySerializer(many=True)
