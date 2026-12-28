from rest_framework import serializers

from core.enums import LifeAreaKey
from plans.models import Task, TaskStage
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
    due_date = serializers.DateField(allow_null=True)
    done_at = serializers.DateTimeField(allow_null=True)

    class Meta:
        model = Task
        fields = [*OWNER, "stage", "title", "due_date", "done_at", *STAMPS]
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
    due_date = serializers.DateField()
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
    stage = serializers.UUIDField(allow_null=True, required=False)
    due_date = serializers.DateField(allow_null=True, required=False)


class TaskUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=120, required=False)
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
