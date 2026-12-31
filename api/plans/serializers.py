from typing import Any

from django.utils.translation import gettext_lazy as _
from rest_framework import serializers

from core.enums import CheckpointSpan, Currency, LifeAreaKey, SavingsFrequency, SavingsState
from habits.serializers import MAX_QUANTITY, quantity_field
from plans.models import Routine, RoutineMark, SavingsMovement, SavingsPlan, Task, TaskStage
from plans.services.tasks import MAX_STAGES, MAX_TASKS

OWNER = ["id", "checkpoint", "goal"]
STAMPS = ["position", "created_at", "updated_at"]


class TaskStageSerializer(serializers.ModelSerializer):
    checkpoint = serializers.UUIDField(source="checkpoint_id", allow_null=True)
    goal = serializers.UUIDField(source="goal_id", allow_null=True)

    class Meta:
        model = TaskStage
        fields = [*OWNER, "title", *STAMPS]
        read_only_fields = fields


class TaskSerializer(serializers.ModelSerializer):
    checkpoint = serializers.UUIDField(source="checkpoint_id", allow_null=True)
    goal = serializers.UUIDField(source="goal_id", allow_null=True)
    stage = serializers.UUIDField(source="stage_id", allow_null=True)
    description = serializers.CharField(allow_null=True)
    due_date = serializers.DateField(allow_null=True)
    done_at = serializers.DateTimeField(allow_null=True)

    class Meta:
        model = Task
        fields = [*OWNER, "stage", "title", "description", "due_date", "done_at", *STAMPS]
        read_only_fields = fields


class TaskListSerializer(serializers.Serializer):
    checkpoint = serializers.UUIDField(allow_null=True)
    goal = serializers.UUIDField(allow_null=True)
    editable = serializers.BooleanField()
    first_day = serializers.DateField()
    last_day = serializers.DateField()
    stages = TaskStageSerializer(many=True)
    tasks = TaskSerializer(many=True)


class TodayTaskSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()
    description = serializers.CharField(allow_null=True)
    due_date = serializers.DateField(allow_null=True)
    done_at = serializers.DateTimeField(allow_null=True)
    late = serializers.BooleanField()
    goal = serializers.UUIDField(allow_null=True)
    checkpoint = serializers.UUIDField(allow_null=True)
    objective = serializers.UUIDField(allow_null=True)
    owner_title = serializers.CharField()
    area = serializers.ChoiceField(choices=LifeAreaKey.choices)


# ----------------------------------------------------------------------- inputs


class TaskStageInputSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=80)


class TaskInputSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=120)
    description = serializers.CharField(
        max_length=280, required=False, allow_null=True, allow_blank=True
    )
    stage = serializers.UUIDField(allow_null=True, required=False)
    due_date = serializers.DateField(allow_null=True, required=False)


class TaskUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=120, required=False)
    description = serializers.CharField(
        max_length=280, required=False, allow_null=True, allow_blank=True
    )
    stage = serializers.UUIDField(allow_null=True, required=False)
    due_date = serializers.DateField(allow_null=True, required=False)
    done = serializers.BooleanField(required=False)


class TaskOrderItemSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    stage = serializers.UUIDField(allow_null=True)


class TaskOrderSerializer(serializers.Serializer):
    stages = serializers.ListField(child=serializers.UUIDField(), max_length=MAX_STAGES)
    tasks = serializers.ListField(child=TaskOrderItemSerializer(), max_length=MAX_TASKS)


class TaskMoveSerializer(serializers.Serializer):
    tasks = serializers.ListField(child=serializers.UUIDField(), min_length=1, max_length=MAX_TASKS)


class TaskTickSyncSerializer(serializers.Serializer):
    """A tick pushed by a device: `updated_at` is when it was made."""

    id = serializers.UUIDField()
    done = serializers.BooleanField()
    updated_at = serializers.DateTimeField()


# --------------------------------------------------------------------- routines


class RoutineItemSerializer(serializers.Serializer):
    id = serializers.UUIDField(help_text="Kept from one version to the next; marks point at it.")
    text = serializers.CharField(max_length=120)


class RoutineListSyncSerializer(serializers.Serializer):
    """A list of a weekday, tied to a habit, as it is stored."""

    id = serializers.UUIDField()
    habit = serializers.UUIDField()
    weekday = serializers.IntegerField(min_value=1, max_value=7, help_text="ISO, 1 is Monday.")
    name = serializers.CharField(max_length=40)
    items = RoutineItemSerializer(many=True)


class RoutineListSerializer(RoutineListSyncSerializer):
    in_today = serializers.BooleanField(
        help_text="False when its habit is no longer linked, active or due on that weekday."
    )


class RoutineVersionSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    effective_from = serializers.DateField()
    lists = RoutineListSerializer(many=True)


class RoutineSyncSerializer(serializers.ModelSerializer):
    """A version as `/sync/pull` sends it."""

    checkpoint = serializers.UUIDField(source="checkpoint_id", allow_null=True)
    goal = serializers.UUIDField(source="goal_id", allow_null=True)
    lists = RoutineListSyncSerializer(many=True)

    class Meta:
        model = Routine
        fields = [*OWNER, "effective_from", "lists", "created_at", "updated_at"]
        read_only_fields = fields


class RoutineMarkSerializer(serializers.ModelSerializer):
    routine = serializers.UUIDField(source="routine_id")
    updated_at = serializers.DateTimeField(
        source="ticked_at", help_text="When it was ticked or unticked on its device."
    )

    class Meta:
        model = RoutineMark
        fields = ["id", "routine", "item", "local_date", "done", "updated_at"]
        read_only_fields = fields


class RoutineMarkSyncSerializer(serializers.Serializer):
    """A tick pushed by a device: `updated_at` is when it was made."""

    id = serializers.UUIDField()
    routine = serializers.UUIDField()
    item = serializers.UUIDField()
    local_date = serializers.DateField()
    done = serializers.BooleanField()
    updated_at = serializers.DateTimeField()


class RoutineSourceSerializer(serializers.Serializer):
    goal = serializers.UUIDField(allow_null=True)
    checkpoint = serializers.UUIDField(allow_null=True)
    title = serializers.CharField()


class RoutineSerializer(serializers.Serializer):
    checkpoint = serializers.UUIDField(allow_null=True)
    goal = serializers.UUIDField(allow_null=True)
    editable = serializers.BooleanField()
    saves_on = serializers.DateField(
        allow_null=True, help_text="From which day a change saved now applies; null when none can."
    )
    week_start = serializers.DateField()
    week_end = serializers.DateField()
    current = RoutineVersionSerializer(allow_null=True)
    waiting = RoutineVersionSerializer(allow_null=True)
    marks = RoutineMarkSerializer(many=True)
    copy_from = RoutineSourceSerializer(allow_null=True)


class RoutineItemInputSerializer(serializers.Serializer):
    id = serializers.UUIDField(required=False)
    text = serializers.CharField(max_length=120)


class RoutineListInputSerializer(serializers.Serializer):
    id = serializers.UUIDField(required=False)
    habit = serializers.UUIDField()
    weekday = serializers.IntegerField(min_value=1, max_value=7)
    name = serializers.CharField(max_length=40)
    items = RoutineItemInputSerializer(many=True)


class RoutineInputSerializer(serializers.Serializer):
    lists = RoutineListInputSerializer(many=True)


class RoutineCopySerializer(serializers.Serializer):
    goal = serializers.UUIDField(allow_null=True, required=False)
    checkpoint = serializers.UUIDField(allow_null=True, required=False)

    def validate(self, attrs: dict[str, Any]) -> dict[str, Any]:
        if bool(attrs.get("goal")) == bool(attrs.get("checkpoint")):
            raise serializers.ValidationError(
                {"goal": _("Choose a goal or a checkpoint.")}, code="required"
            )
        return attrs


class TodayRoutineItemSerializer(RoutineItemSerializer):
    done = serializers.BooleanField()


class TodayRoutineSerializer(serializers.Serializer):
    routine = serializers.UUIDField()
    name = serializers.CharField()
    items = TodayRoutineItemSerializer(many=True)


class RoutineWeekQuerySerializer(serializers.Serializer):
    week = serializers.DateField(required=False)


# --------------------------------------------------------------------- savings


def _movement_amount(**kwargs: Any) -> serializers.IntegerField:
    """Negative when money is taken out."""
    return serializers.IntegerField(min_value=-MAX_QUANTITY, max_value=MAX_QUANTITY, **kwargs)


class SavingsPlanSyncSerializer(serializers.ModelSerializer):
    """A plan as `/sync/pull` sends it: what the user agreed, without the numbers of the day."""

    objective = serializers.UUIDField(source="objective_id", read_only=True)
    total = quantity_field()
    starting_amount = quantity_field()
    day = serializers.IntegerField(min_value=1, max_value=31)

    class Meta:
        model = SavingsPlan
        fields = [
            "id",
            "objective",
            "name",
            "total",
            "starting_amount",
            "first_day",
            "deadline",
            "frequency",
            "day",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class SavingsFiguresSerializer(serializers.Serializer):
    saved = quantity_field()
    missing = quantity_field()
    contribution = quantity_field(help_text="What the current period asks for.")
    contributed = quantity_field(help_text="What the current period already has.")
    pending = quantity_field()
    next_contribution = quantity_field(help_text="What each later period would ask for.")
    due_on = serializers.DateField(allow_null=True)
    periods_left = serializers.IntegerField(min_value=0)
    balance = _movement_amount(help_text="Ahead of the even pace when positive, behind it if not.")
    state = serializers.ChoiceField(choices=SavingsState.choices)
    projected_on = serializers.DateField(allow_null=True)


class SavingsPlanSerializer(SavingsPlanSyncSerializer, SavingsFiguresSerializer):
    class Meta(SavingsPlanSyncSerializer.Meta):
        fields = [
            *SavingsPlanSyncSerializer.Meta.fields,
            *SavingsFiguresSerializer().fields,
        ]
        read_only_fields = fields

    def to_representation(self, instance: Any) -> dict[str, Any]:
        plan, now = instance
        return {
            **SavingsPlanSyncSerializer(plan).data,
            **SavingsFiguresSerializer(now).data,
        }


class SavingsCheckpointSerializer(serializers.Serializer):
    checkpoint = serializers.UUIDField()
    span = serializers.ChoiceField(choices=CheckpointSpan.choices)
    period_start = serializers.DateField()
    expected_value = quantity_field(allow_null=True)
    proposed_value = quantity_field()


class SavingsPlanListSerializer(serializers.Serializer):
    objective = serializers.UUIDField()
    currency = serializers.ChoiceField(choices=Currency.choices, allow_null=True)
    editable = serializers.BooleanField()
    plans = SavingsPlanSerializer(many=True)
    checkpoints = SavingsCheckpointSerializer(many=True)


class SavingsPreviewSerializer(serializers.Serializer):
    contribution = quantity_field()
    periods_left = serializers.IntegerField(min_value=0)
    due_on = serializers.DateField(allow_null=True)
    checkpoints = SavingsCheckpointSerializer(many=True)


class SavingsMovementSerializer(serializers.ModelSerializer):
    plan = serializers.UUIDField(source="plan_id", read_only=True)
    amount = _movement_amount()

    class Meta:
        model = SavingsMovement
        fields = ["id", "plan", "amount", "local_date", "note", "created_at", "updated_at"]
        read_only_fields = fields


class SavingsPlanUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=40, required=False)
    total = quantity_field(required=False)
    deadline = serializers.DateField(required=False)
    frequency = serializers.ChoiceField(choices=SavingsFrequency.choices, required=False)
    day = serializers.IntegerField(min_value=1, max_value=31, required=False)


class SavingsPlanPreviewSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=40)
    total = quantity_field()
    starting_amount = quantity_field(required=False)
    deadline = serializers.DateField(required=False)
    frequency = serializers.ChoiceField(choices=SavingsFrequency.choices)
    day = serializers.IntegerField(min_value=1, max_value=31)


class SavingsPlanInputSerializer(SavingsPlanPreviewSerializer):
    fill_checkpoints = serializers.BooleanField(required=False)


class SavingsMovementInputSerializer(serializers.Serializer):
    amount = _movement_amount()
    local_date = serializers.DateField()
    note = serializers.CharField(max_length=280, required=False, allow_null=True, allow_blank=True)


class SavingsMovementUpdateSerializer(serializers.Serializer):
    amount = _movement_amount(required=False)
    local_date = serializers.DateField(required=False)
    note = serializers.CharField(max_length=280, required=False, allow_null=True, allow_blank=True)


class SavingsMovementSyncSerializer(SavingsMovementInputSerializer):
    """A movement pushed by a device: `updated_at` is when it was recorded."""

    id = serializers.UUIDField()
    plan = serializers.UUIDField()
    updated_at = serializers.DateTimeField()


class TodayContributionSerializer(serializers.Serializer):
    plan = serializers.UUIDField()
    name = serializers.CharField()
    objective = serializers.UUIDField()
    objective_title = serializers.CharField()
    area = serializers.ChoiceField(choices=LifeAreaKey.choices)
    currency = serializers.ChoiceField(choices=Currency.choices)
    amount = quantity_field(help_text="What the period still asks for.")
    due_on = serializers.DateField()


class TodaySavingSerializer(TodayContributionSerializer):
    """A running savings plan, due today or not (flow 27)."""

    due_on = serializers.DateField(allow_null=True)
    saved = quantity_field()
    total = quantity_field()
    state = serializers.ChoiceField(choices=SavingsState.choices)
