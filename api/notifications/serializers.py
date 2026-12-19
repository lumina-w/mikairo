from django.utils.translation import gettext as _
from rest_framework import serializers

from core.enums import HabitKind, MilestoneUnit, NotificationType
from notifications.models import Notification
from tracking.models import Milestone


class NotificationSerializer(serializers.ModelSerializer):
    type = serializers.ChoiceField(choices=NotificationType.choices)
    payload = serializers.DictField()
    read_at = serializers.DateTimeField(allow_null=True)

    class Meta:
        model = Notification
        fields = ["id", "type", "payload", "read_at", "created_at"]
        read_only_fields = fields


class ReadAllSerializer(serializers.Serializer):
    updated = serializers.IntegerField(min_value=0)


class MilestoneSerializer(serializers.ModelSerializer):
    habit = serializers.UUIDField(source="habit_id")
    habit_title = serializers.CharField(source="habit.title")
    threshold = serializers.IntegerField(min_value=1)
    threshold_unit = serializers.ChoiceField(choices=MilestoneUnit.choices)
    seen_at = serializers.DateTimeField(allow_null=True)
    message = serializers.SerializerMethodField()

    class Meta:
        model = Milestone
        fields = [
            "id",
            "habit",
            "habit_title",
            "threshold",
            "threshold_unit",
            "streak_started_on",
            "achieved_at",
            "seen_at",
            "message",
        ]
        read_only_fields = fields

    def get_message(self, obj: Milestone) -> str:
        """Flow 18 decision 2: by the habit's kind and the milestone's unit."""
        return _message(obj.habit.kind, obj.threshold_unit) % {"count": obj.threshold}


def _message(kind: str, unit: str) -> str:
    if kind == HabitKind.NEGATIVE:
        if unit == MilestoneUnit.WEEKS:
            return _("%(count)s weeks clean. Keep it up!")
        if unit == MilestoneUnit.MONTHS:
            return _("%(count)s months clean. Keep it up!")
        return _("%(count)s days clean. Keep it up!")
    if unit == MilestoneUnit.WEEKS:
        return _("%(count)s weeks in a row. Keep going!")
    if unit == MilestoneUnit.MONTHS:
        return _("%(count)s months in a row. Keep going!")
    return _("%(count)s days in a row. Keep going!")
