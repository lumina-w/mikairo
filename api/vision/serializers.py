from datetime import date
from typing import Any

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from core.enums import (
    CHECKPOINT_STATES,
    CheckpointSpan,
    Currency,
    GoalHorizon,
    LifeAreaKey,
    MetricDirection,
    MetricUnit,
    ObjectivePriority,
    ObjectiveType,
)
from core.time import local_today
from habits.serializers import MAX_QUANTITY
from vision.models import Checkpoint, Objective, ObjectiveReading, Vision, VisionImage
from vision.selectors.visions import cover_id
from vision.services.checkpoints import state_of
from vision.services.periods import opens_on
from vision.services.progress import expected_pct, vision_progress


def _value(**kwargs: Any) -> serializers.IntegerField:
    return serializers.IntegerField(min_value=0, max_value=MAX_QUANTITY, **kwargs)


def _pct() -> serializers.DecimalField:
    return serializers.DecimalField(max_digits=5, decimal_places=2, coerce_to_string=False)


def image_url(image_id: Any) -> str:
    return f"/api/v1/vision-images/{image_id}"


class VisionImageSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = VisionImage
        fields = ["id", "url"]
        read_only_fields = fields

    def get_url(self, obj: VisionImage) -> str:
        return image_url(obj.id)


class CheckpointSyncSerializer(serializers.ModelSerializer):
    objective = serializers.UUIDField(source="objective_id", read_only=True)
    expected_value = _value(allow_null=True)
    final_value = _value(allow_null=True)
    opens_on = serializers.SerializerMethodField()

    class Meta:
        model = Checkpoint
        fields = [
            "id",
            "objective",
            "span",
            "period_start",
            "period_end",
            "opens_on",
            "expected_value",
            "expected_text",
            "done",
            "result",
            "final_value",
            "closed_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_opens_on(self, obj: Checkpoint) -> date:
        return opens_on(obj.span, obj.period_start)


class CheckpointSerializer(CheckpointSyncSerializer):
    state = serializers.SerializerMethodField()
    goal = serializers.SerializerMethodField()
    habits = serializers.SerializerMethodField()
    tasks_count = serializers.IntegerField(min_value=0)
    tasks_done = serializers.IntegerField(min_value=0)
    routine_lists = serializers.IntegerField(min_value=0)

    class Meta(CheckpointSyncSerializer.Meta):
        fields = [
            *(f for f in CheckpointSyncSerializer.Meta.fields if f != "result"),
            "state",
            "goal",
            "habits",
            "tasks_count",
            "tasks_done",
            "routine_lists",
        ]
        read_only_fields = fields

    @extend_schema_field(serializers.ChoiceField(choices=CHECKPOINT_STATES))
    def get_state(self, obj: Checkpoint) -> str:
        return state_of(obj, local_today(self.context["user"]))

    @extend_schema_field(serializers.UUIDField(allow_null=True))
    def get_goal(self, obj: Checkpoint) -> str | None:
        """The parent goal of the quarter it became."""
        for goal in obj.live_goals:  # type: ignore[attr-defined]
            if goal.horizon == GoalHorizon.QUARTERLY and goal.period_start == obj.period_start:
                return str(goal.id)
        return None

    @extend_schema_field(serializers.ListField(child=serializers.UUIDField()))
    def get_habits(self, obj: Checkpoint) -> list[str]:
        return [str(h.id) for h in obj.live_habits]  # type: ignore[attr-defined]


class ObjectiveSyncSerializer(serializers.ModelSerializer):
    """An objective pulled by `/sync/pull`, flat (its checkpoints are pulled apart)."""

    vision = serializers.UUIDField(source="vision_id", read_only=True)
    year = serializers.IntegerField(source="vision.year", read_only=True)
    area = serializers.SerializerMethodField()
    habit = serializers.UUIDField(source="habit_id", allow_null=True)
    start_value = _value(allow_null=True)
    minimum = _value(allow_null=True)
    target = _value(allow_null=True)
    current_value = _value(allow_null=True)
    progress_pct = _pct()
    images = serializers.SerializerMethodField()

    class Meta:
        model = Objective
        fields = [
            "id",
            "vision",
            "year",
            "area",
            "type",
            "title",
            "why",
            "verification",
            "item_model",
            "first_day",
            "deadline",
            "priority",
            "unit",
            "currency",
            "direction",
            "start_value",
            "minimum",
            "target",
            "habit",
            "current_value",
            "progress_pct",
            "status",
            "achieved_on",
            "drop_note",
            "images",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    @extend_schema_field(serializers.ChoiceField(choices=LifeAreaKey.choices))
    def get_area(self, obj: Objective) -> str:
        return str(obj.area.key)

    @extend_schema_field(VisionImageSerializer(many=True))
    def get_images(self, obj: Objective) -> list[dict]:
        return list(VisionImageSerializer(obj.all_images, many=True).data)  # type: ignore[attr-defined]


class ObjectiveSerializer(ObjectiveSyncSerializer):
    expected_pct = serializers.SerializerMethodField()
    savings_plans = serializers.IntegerField(source="savings_count", min_value=0)
    checkpoints = serializers.SerializerMethodField()

    class Meta(ObjectiveSyncSerializer.Meta):
        fields = [
            *ObjectiveSyncSerializer.Meta.fields,
            "expected_pct",
            "savings_plans",
            "checkpoints",
        ]
        read_only_fields = fields

    @extend_schema_field(_pct())
    def get_expected_pct(self, obj: Objective) -> Any:
        return expected_pct(obj, local_today(obj.user))

    @extend_schema_field(CheckpointSerializer(many=True))
    def get_checkpoints(self, obj: Objective) -> list[dict]:
        rows = obj.live_checkpoints  # type: ignore[attr-defined]
        return list(CheckpointSerializer(rows, many=True, context={"user": obj.user}).data)


class VisionSyncSerializer(serializers.ModelSerializer):
    cover_url = serializers.SerializerMethodField()

    class Meta:
        model = Vision
        fields = ["id", "year", "phrase", "cover_url", "created_at", "updated_at"]
        read_only_fields = fields

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_cover_url(self, obj: Vision) -> str | None:
        found = cover_id(obj)
        return image_url(found) if found else None


class VisionSerializer(VisionSyncSerializer):
    progress_pct = serializers.SerializerMethodField()
    objectives = serializers.SerializerMethodField()

    class Meta(VisionSyncSerializer.Meta):
        fields = [*VisionSyncSerializer.Meta.fields, "progress_pct", "objectives"]
        read_only_fields = fields

    @extend_schema_field(_pct())
    def get_progress_pct(self, obj: Vision) -> Any:
        return vision_progress(self.context["objectives"])

    @extend_schema_field(ObjectiveSerializer(many=True))
    def get_objectives(self, obj: Vision) -> list[dict]:
        return list(ObjectiveSerializer(self.context["objectives"], many=True).data)


class ObjectiveReadingSerializer(serializers.ModelSerializer):
    objective = serializers.UUIDField(source="objective_id", read_only=True)
    value = _value()

    class Meta:
        model = ObjectiveReading
        fields = ["id", "objective", "local_date", "value", "note", "created_at", "updated_at"]
        read_only_fields = fields


# ----------------------------------------------------------------------- inputs


class VisionInputSerializer(serializers.Serializer):
    phrase = serializers.CharField(
        max_length=160, required=False, allow_null=True, allow_blank=True
    )


class CheckpointUpdateSerializer(serializers.Serializer):
    expected_value = _value(required=False, allow_null=True)
    expected_text = serializers.CharField(
        max_length=280, required=False, allow_null=True, allow_blank=True
    )
    done = serializers.BooleanField(required=False)


class CheckpointInputSerializer(serializers.Serializer):
    span = serializers.ChoiceField(choices=CheckpointSpan.choices)
    period_start = serializers.DateField()
    expected_value = _value(required=False, allow_null=True)
    expected_text = serializers.CharField(
        max_length=280, required=False, allow_null=True, allow_blank=True
    )


class ObjectiveUpdateSerializer(serializers.Serializer):
    area = serializers.ChoiceField(choices=LifeAreaKey.choices, required=False)
    title = serializers.CharField(min_length=3, max_length=80, required=False)
    why = serializers.CharField(min_length=1, max_length=500, required=False)
    verification = serializers.CharField(
        max_length=500, required=False, allow_null=True, allow_blank=True
    )
    item_model = serializers.CharField(
        max_length=120, required=False, allow_null=True, allow_blank=True
    )
    deadline = serializers.DateField(required=False)
    priority = serializers.ChoiceField(choices=ObjectivePriority.choices, required=False)
    unit = serializers.ChoiceField(choices=MetricUnit.choices, required=False, allow_null=True)
    currency = serializers.ChoiceField(choices=Currency.choices, required=False, allow_null=True)
    direction = serializers.ChoiceField(
        choices=MetricDirection.choices, required=False, allow_null=True
    )
    start_value = _value(required=False, allow_null=True)
    minimum = _value(required=False, allow_null=True)
    target = _value(required=False, allow_null=True)
    habit = serializers.UUIDField(required=False, allow_null=True)
    updated_at = serializers.DateTimeField(required=False, write_only=True)


class ObjectiveCreateSerializer(ObjectiveUpdateSerializer):
    updated_at = None  # type: ignore[assignment]
    area = serializers.ChoiceField(choices=LifeAreaKey.choices)
    type = serializers.ChoiceField(choices=ObjectiveType.choices)
    title = serializers.CharField(min_length=3, max_length=80)
    why = serializers.CharField(min_length=1, max_length=500)
    checkpoints = CheckpointInputSerializer(many=True, required=False, max_length=6)  # type: ignore[call-arg]


class ObjectiveAchieveSerializer(serializers.Serializer):
    achieved_on = serializers.DateField(required=False, allow_null=True)


class ObjectiveDropSerializer(serializers.Serializer):
    note = serializers.CharField(max_length=280, required=False, allow_null=True, allow_blank=True)


class ObjectiveReadingInputSerializer(serializers.Serializer):
    local_date = serializers.DateField()
    value = _value()
    note = serializers.CharField(max_length=280, required=False, allow_null=True, allow_blank=True)


class VisionImageUploadSerializer(serializers.Serializer):
    image = serializers.FileField()
