from rest_framework import serializers

from focus.models import (
    BacklogItem,
    BacklogStage,
    FocusPreset,
    FocusSession,
    FocusSource,
    FocusStatus,
    SessionPlanItem,
)
from integrations.serializers import CalendarEventInstanceSerializer


class FocusConfigSerializer(serializers.Serializer):
    work_minutes = serializers.IntegerField(min_value=1, max_value=180)
    break_minutes = serializers.IntegerField(min_value=0, max_value=60)
    long_break_minutes = serializers.IntegerField(min_value=1, max_value=60, allow_null=True)
    cycles = serializers.IntegerField(min_value=1, max_value=12)


class FocusPresetSerializer(serializers.ModelSerializer):
    long_break_minutes = serializers.IntegerField(allow_null=True)
    is_default = serializers.BooleanField()

    class Meta:
        model = FocusPreset
        fields = [
            "id",
            "name",
            "work_minutes",
            "break_minutes",
            "long_break_minutes",
            "cycles",
            "is_default",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class FocusPresetInputSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=1, max_length=40)
    work_minutes = serializers.IntegerField(min_value=1, max_value=180)
    break_minutes = serializers.IntegerField(min_value=0, max_value=60)
    long_break_minutes = serializers.IntegerField(
        min_value=1, max_value=60, allow_null=True, required=False
    )
    cycles = serializers.IntegerField(min_value=1, max_value=12)


class FocusPresetUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(min_length=1, max_length=40, required=False)
    work_minutes = serializers.IntegerField(min_value=1, max_value=180, required=False)
    break_minutes = serializers.IntegerField(min_value=0, max_value=60, required=False)
    long_break_minutes = serializers.IntegerField(
        min_value=1, max_value=60, allow_null=True, required=False
    )
    cycles = serializers.IntegerField(min_value=1, max_value=12, required=False)
    updated_at = serializers.DateTimeField(required=False, write_only=True)


class FocusSessionSerializer(serializers.ModelSerializer):
    habit = serializers.UUIDField(source="habit_id")
    event_instance = serializers.UUIDField(source="event_instance_id", allow_null=True)
    preset = serializers.UUIDField(source="preset_id", allow_null=True)
    config = FocusConfigSerializer()
    ended_at = serializers.DateTimeField(allow_null=True)
    focused_seconds = serializers.IntegerField(min_value=0)
    cycles_completed = serializers.IntegerField(min_value=0)
    note = serializers.CharField(allow_null=True)

    class Meta:
        model = FocusSession
        fields = [
            "id",
            "habit",
            "event_instance",
            "preset",
            "config",
            "started_at",
            "ended_at",
            "focused_seconds",
            "cycles_completed",
            "status",
            "source",
            "note",
            "planned_items",
            "done_items",
            "plan_progress_pct",
            "is_deleted",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class FocusSessionCreateSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    habit = serializers.UUIDField()
    event_instance = serializers.UUIDField(allow_null=True, required=False)
    preset = serializers.UUIDField(allow_null=True, required=False)
    config = FocusConfigSerializer(required=False)
    source = serializers.ChoiceField(  # type: ignore[assignment]
        choices=FocusSource.choices,
        required=False,
        help_text="Deprecated (flow 16): only `timer`, and ignored; `manual` is refused.",
    )
    started_at = serializers.DateTimeField()
    ended_at = serializers.DateTimeField(allow_null=True, required=False)
    focused_seconds = serializers.IntegerField(min_value=0, required=False)
    cycles_completed = serializers.IntegerField(min_value=0, required=False)
    note = serializers.CharField(allow_null=True, required=False, max_length=280, allow_blank=True)
    updated_at = serializers.DateTimeField()


class FocusSessionUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=[
            (FocusStatus.COMPLETED, "completed"),
            (FocusStatus.INTERRUPTED, "interrupted"),
            (FocusStatus.ABANDONED, "abandoned"),
        ],
        required=False,
    )
    ended_at = serializers.DateTimeField(required=False)
    focused_seconds = serializers.IntegerField(min_value=0, required=False)
    cycles_completed = serializers.IntegerField(min_value=0, required=False)
    event_instance = serializers.UUIDField(allow_null=True, required=False)
    note = serializers.CharField(allow_null=True, required=False, max_length=280, allow_blank=True)
    updated_at = serializers.DateTimeField(required=False, write_only=True)


class FocusSessionStartedSerializer(serializers.Serializer):
    session = FocusSessionSerializer()
    suggested_event_instance = CalendarEventInstanceSerializer(allow_null=True)


class CurrentBlockSerializer(serializers.Serializer):
    habit = serializers.UUIDField()
    instance = CalendarEventInstanceSerializer(allow_null=True)
    overlaps_with = serializers.CharField(allow_null=True)


class FocusSessionSyncSerializer(serializers.Serializer):
    """Full session state pushed through `/sync/push`."""

    id = serializers.UUIDField()
    habit = serializers.UUIDField()
    event_instance = serializers.UUIDField(allow_null=True, required=False)
    preset = serializers.UUIDField(allow_null=True, required=False)
    config = FocusConfigSerializer()
    started_at = serializers.DateTimeField()
    ended_at = serializers.DateTimeField(allow_null=True, required=False)
    focused_seconds = serializers.IntegerField(min_value=0)
    cycles_completed = serializers.IntegerField(min_value=0)
    status = serializers.ChoiceField(choices=FocusStatus.choices)
    source = serializers.ChoiceField(  # type: ignore[assignment]
        choices=FocusSource.choices,
        required=False,
        help_text="Deprecated (flow 16): only `timer`, and ignored; `manual` is refused.",
    )
    note = serializers.CharField(allow_null=True, required=False, max_length=280, allow_blank=True)
    updated_at = serializers.DateTimeField()


class BacklogStageSerializer(serializers.ModelSerializer):
    habit = serializers.UUIDField(source="habit_id")

    class Meta:
        model = BacklogStage
        fields = ["id", "habit", "title", "position", "created_at", "updated_at"]
        read_only_fields = fields


class BacklogItemSerializer(serializers.ModelSerializer):
    habit = serializers.UUIDField(source="habit_id")
    stage = serializers.UUIDField(source="stage_id", allow_null=True)
    done_at = serializers.DateTimeField(allow_null=True)

    class Meta:
        model = BacklogItem
        fields = [
            "id",
            "habit",
            "stage",
            "title",
            "position",
            "done_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class BacklogSerializer(serializers.Serializer):
    habit = serializers.UUIDField()
    stages = BacklogStageSerializer(many=True)
    items = BacklogItemSerializer(many=True)


class BacklogStageInputSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=80)


class BacklogItemInputSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=120)
    stage = serializers.UUIDField(allow_null=True, required=False)
    session = serializers.UUIDField(
        allow_null=True,
        required=False,
        help_text="A running session of the habit: the new item also joins its plan (flow 16).",
    )


class BacklogItemUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=120, required=False)
    stage = serializers.UUIDField(allow_null=True, required=False)
    done = serializers.BooleanField(required=False)


class BacklogOrderItemSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    stage = serializers.UUIDField(allow_null=True)


class BacklogOrderSerializer(serializers.Serializer):
    stages = serializers.ListField(child=serializers.UUIDField(), max_length=30)
    items = serializers.ListField(child=BacklogOrderItemSerializer(), max_length=300)


class SessionPlanItemSerializer(serializers.ModelSerializer):
    session = serializers.UUIDField(source="session_id")
    item = serializers.UUIDField(source="item_id")
    title = serializers.CharField(source="item.title")

    class Meta:
        model = SessionPlanItem
        fields = [
            "id",
            "session",
            "item",
            "title",
            "sort_order",
            "moved",
            "done",
            "is_deleted",
            "updated_at",
        ]
        read_only_fields = fields


class SessionPlanItemSyncSerializer(serializers.Serializer):
    """A plan row pushed through `/sync/push` (flow 16)."""

    id = serializers.UUIDField()
    session = serializers.UUIDField()
    item = serializers.UUIDField()
    sort_order = serializers.IntegerField(min_value=0, max_value=1000)
    moved = serializers.BooleanField()
    done = serializers.BooleanField()
    updated_at = serializers.DateTimeField()
