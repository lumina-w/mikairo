from datetime import date
from typing import Any

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from core.enums import (
    CHECKPOINT_STATES,
    OPEN_OBJECTIVE,
    AttentionReason,
    CheckpointResult,
    CheckpointSpan,
    Currency,
    GoalHorizon,
    GoalStatus,
    LifeAreaKey,
    MetricDirection,
    MetricUnit,
    ObjectivePace,
    ObjectivePriority,
    ObjectiveStatus,
    ObjectiveType,
    ReviewDecision,
    ReviewMissing,
    SavingsState,
    UpcomingKind,
)
from core.time import local_today
from habits.serializers import MAX_QUANTITY
from vision.models import (
    Checkpoint,
    Objective,
    ObjectiveReading,
    ObjectiveReview,
    Vision,
    VisionImage,
)
from vision.selectors.following import RECORD_KINDS
from vision.selectors.visions import cover_id
from vision.services.checkpoints import state_of
from vision.services.periods import opens_on
from vision.services.progress import expected_pct, is_met, pace_of, vision_progress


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
        fields = ["id", "url", "title", "description"]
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
            "resources",
            "first_day",
            "started_on",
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
            "sort_order",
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
    pace = serializers.SerializerMethodField()
    met = serializers.SerializerMethodField()
    savings_plans = serializers.IntegerField(source="savings_count", min_value=0)
    checkpoints = serializers.SerializerMethodField()

    class Meta(ObjectiveSyncSerializer.Meta):
        fields = [
            *ObjectiveSyncSerializer.Meta.fields,
            "expected_pct",
            "pace",
            "met",
            "savings_plans",
            "checkpoints",
        ]
        read_only_fields = fields

    @extend_schema_field(_pct())
    def get_expected_pct(self, obj: Objective) -> Any:
        return expected_pct(obj, local_today(obj.user))

    @extend_schema_field(serializers.ChoiceField(choices=ObjectivePace.choices, allow_null=True))
    def get_pace(self, obj: Objective) -> str | None:
        return pace_of(obj, local_today(obj.user))

    @extend_schema_field(serializers.BooleanField(allow_null=True))
    def get_met(self, obj: Objective) -> bool | None:
        return is_met(obj)

    @extend_schema_field(CheckpointSerializer(many=True))
    def get_checkpoints(self, obj: Objective) -> list[dict]:
        rows = obj.live_checkpoints  # type: ignore[attr-defined]
        return list(CheckpointSerializer(rows, many=True, context={"user": obj.user}).data)


class VisionSyncSerializer(serializers.ModelSerializer):
    cover_url = serializers.SerializerMethodField()

    class Meta:
        model = Vision
        fields = ["id", "year", "title", "phrase", "cover_url", "created_at", "updated_at"]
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


# ----------------------------------------------------------- the year at a glance


class OverviewCountsSerializer(serializers.Serializer):
    on_pace = serializers.IntegerField(min_value=0)
    behind = serializers.IntegerField(min_value=0)
    planned = serializers.IntegerField(min_value=0)
    achieved = serializers.IntegerField(min_value=0)


class AttentionSerializer(serializers.Serializer):
    objective = serializers.UUIDField()
    title = serializers.CharField()
    area = serializers.ChoiceField(choices=LifeAreaKey.choices)
    reason = serializers.ChoiceField(choices=AttentionReason.choices)
    since = serializers.DateField(allow_null=True)
    progress_pct = _pct()
    expected_pct = _pct()
    quarter = serializers.IntegerField(min_value=1, max_value=4, allow_null=True)


class UpcomingEventSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=UpcomingKind.choices)
    count = serializers.IntegerField(min_value=1)
    quarter = serializers.IntegerField(min_value=1, max_value=4, allow_null=True)
    month = serializers.IntegerField(min_value=1, max_value=12, allow_null=True)
    title = serializers.CharField(allow_null=True)


class UpcomingSerializer(serializers.Serializer):
    date = serializers.DateField()
    events = UpcomingEventSerializer(many=True)


class MissingPeriodSerializer(serializers.Serializer):
    span = serializers.ChoiceField(choices=CheckpointSpan.choices)
    period_start = serializers.DateField()
    period_end = serializers.DateField()


class OverviewAreaSerializer(serializers.Serializer):
    area = serializers.ChoiceField(choices=LifeAreaKey.choices)
    active = serializers.IntegerField(min_value=0)
    planned = serializers.IntegerField(min_value=0)
    achieved = serializers.IntegerField(min_value=0)
    progress_pct = serializers.DecimalField(
        max_digits=5, decimal_places=2, coerce_to_string=False, allow_null=True
    )
    expected_pct = serializers.DecimalField(
        max_digits=5, decimal_places=2, coerce_to_string=False, allow_null=True
    )
    pace = serializers.ChoiceField(choices=ObjectivePace.choices, allow_null=True)


class VisionYearsSerializer(serializers.Serializer):
    years = serializers.ListField(child=serializers.IntegerField())


class VisionOverviewSerializer(serializers.Serializer):
    year = serializers.IntegerField()
    progress_pct = _pct()
    expected_pct = _pct()
    counts = OverviewCountsSerializer()
    attention = AttentionSerializer(many=True)
    upcoming = UpcomingSerializer(many=True)
    missing = MissingPeriodSerializer(many=True)
    areas = OverviewAreaSerializer(many=True)


# ---------------------------------------------------------- the balance of the year


class CarriedObjectiveSerializer(serializers.Serializer):
    """Where an objective went: the one that continues it."""

    objective = serializers.UUIDField()
    year = serializers.IntegerField()


class BalanceObjectiveSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()
    area = serializers.ChoiceField(choices=LifeAreaKey.choices)
    type = serializers.ChoiceField(choices=ObjectiveType.choices)
    status = serializers.ChoiceField(choices=ObjectiveStatus.choices)
    progress_pct = _pct()
    deadline = serializers.DateField()
    unit = serializers.ChoiceField(choices=MetricUnit.choices, allow_null=True)
    currency = serializers.ChoiceField(choices=Currency.choices, allow_null=True)
    direction = serializers.ChoiceField(choices=MetricDirection.choices, allow_null=True)
    current_value = _value(allow_null=True)
    target = _value(allow_null=True)
    achieved_on = serializers.DateField(allow_null=True)
    drop_note = serializers.CharField(allow_null=True)
    image_url = serializers.SerializerMethodField()
    carried_to = CarriedObjectiveSerializer(allow_null=True)

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_image_url(self, obj: dict[str, Any]) -> str | None:
        return image_url(obj["image"]) if obj["image"] else None


class BalanceCheckpointsSerializer(serializers.Serializer):
    reached = serializers.IntegerField(min_value=0)
    missed = serializers.IntegerField(min_value=0)


class VisionBalanceSerializer(serializers.Serializer):
    year = serializers.IntegerField()
    opens_on = serializers.DateField()
    closes_on = serializers.DateField()
    editable = serializers.BooleanField()
    final = serializers.BooleanField()
    learned = serializers.CharField(allow_null=True)
    progress_pct = _pct()
    checkpoints = BalanceCheckpointsSerializer()
    achieved = BalanceObjectiveSerializer(many=True)
    dropped = BalanceObjectiveSerializer(many=True)
    open = BalanceObjectiveSerializer(many=True)
    areas = OverviewAreaSerializer(many=True)


# --------------------------------------------------------------------- the plan


class PlanObjectiveSerializer(serializers.ModelSerializer):
    """What the Plan view writes of an objective (flow 26)."""

    area = serializers.SerializerMethodField()
    progress_pct = _pct()

    class Meta:
        model = Objective
        fields = [
            "id",
            "title",
            "area",
            "type",
            "status",
            "priority",
            "deadline",
            "unit",
            "currency",
            "current_value",
            "progress_pct",
        ]
        read_only_fields = fields

    @extend_schema_field(serializers.ChoiceField(choices=LifeAreaKey.choices))
    def get_area(self, obj: Objective) -> str:
        return str(obj.area.key)


class PlanCheckpointSerializer(serializers.ModelSerializer):
    expected_value = _value(allow_null=True)
    final_value = _value(allow_null=True)

    class Meta:
        model = Checkpoint
        fields = ["id", "span", "period_start", "expected_value", "expected_text", "final_value"]
        read_only_fields = fields


class PlanGoalSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()
    status = serializers.ChoiceField(choices=GoalStatus.choices)
    progress_pct = _pct()


class PlanTasksSerializer(serializers.Serializer):
    done = serializers.IntegerField(min_value=0)
    total = serializers.IntegerField(min_value=0)
    late = serializers.IntegerField(min_value=0)


class PlanSavingsSerializer(serializers.Serializer):
    plans = serializers.IntegerField(min_value=1)
    pending = _value(help_text="What their current period still asks for.")
    balance = serializers.IntegerField(min_value=-MAX_QUANTITY, max_value=MAX_QUANTITY)
    state = serializers.ChoiceField(choices=SavingsState.choices)


class PlanLineSerializer(serializers.Serializer):
    checkpoint = PlanCheckpointSerializer()
    state = serializers.ChoiceField(choices=CHECKPOINT_STATES)
    goal = PlanGoalSerializer(allow_null=True)
    tasks = PlanTasksSerializer()
    routine_lists = serializers.IntegerField(min_value=0)


class PlanEntrySerializer(serializers.Serializer):
    objective = PlanObjectiveSerializer()
    expected_pct = _pct()
    checkpoints = PlanLineSerializer(many=True)
    savings = PlanSavingsSerializer(allow_null=True)


class VisionPlanSerializer(serializers.Serializer):
    year = serializers.IntegerField()
    quarter = serializers.IntegerField(min_value=1, max_value=4)
    period_start = serializers.DateField()
    period_end = serializers.DateField()
    objectives = PlanEntrySerializer(many=True)


class VisionPlanQuerySerializer(serializers.Serializer):
    quarter = serializers.IntegerField(min_value=1, max_value=4)


# ---------------------------------------------------------------------- reviews


class ObjectiveReviewSerializer(serializers.ModelSerializer):
    objective = serializers.UUIDField(source="objective_id", read_only=True)

    class Meta:
        model = ObjectiveReview
        fields = [
            "id",
            "objective",
            "period_start",
            "decision",
            "missing",
            "note",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class ReviewCheckpointSerializer(serializers.Serializer):
    checkpoint = PlanCheckpointSerializer()
    result = serializers.ChoiceField(source="checkpoint.result", choices=CheckpointResult.choices)
    missing = _value(allow_null=True)


class ReviewLaterSerializer(serializers.Serializer):
    checkpoint = PlanCheckpointSerializer()
    spread_value = _value(allow_null=True)


class ReviewTaskSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()


class ReviewItemSerializer(serializers.Serializer):
    objective = PlanObjectiveSerializer()
    image_url = serializers.SerializerMethodField()
    expected_pct = _pct()
    checkpoints = ReviewCheckpointSerializer(many=True)
    later = ReviewLaterSerializer(many=True)
    pending_tasks = ReviewTaskSerializer(many=True)
    savings = PlanSavingsSerializer(allow_null=True)
    decision = ObjectiveReviewSerializer(allow_null=True)

    @extend_schema_field(serializers.CharField(allow_null=True))
    def get_image_url(self, obj: dict[str, Any]) -> str | None:
        return image_url(obj["image"]) if obj["image"] else None


class ReviewSerializer(serializers.Serializer):
    year = serializers.IntegerField()
    quarter = serializers.IntegerField(min_value=1, max_value=4)
    period_start = serializers.DateField()
    period_end = serializers.DateField()
    closes_on = serializers.DateField()
    editable = serializers.BooleanField()
    reached = serializers.IntegerField(min_value=0)
    missed = serializers.IntegerField(min_value=0)
    progress_pct = _pct()
    expected_pct = _pct()
    objectives = ReviewItemSerializer(many=True)


class OpenReviewSerializer(serializers.Serializer):
    year = serializers.IntegerField()
    quarter = serializers.IntegerField(min_value=1, max_value=4)
    period_start = serializers.DateField()
    closes_on = serializers.DateField()
    decided = serializers.IntegerField(min_value=0)
    total = serializers.IntegerField(min_value=1)


class CurrentReviewSerializer(serializers.Serializer):
    review = OpenReviewSerializer(allow_null=True)


# ----------------------------------------------------------------------- inputs


class VisionInputSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=60, required=False, allow_null=True, allow_blank=True)
    phrase = serializers.CharField(
        max_length=160, required=False, allow_null=True, allow_blank=True
    )


class BalanceInputSerializer(serializers.Serializer):
    learned = serializers.CharField(max_length=1000, allow_null=True, allow_blank=True)


class ObjectiveCarrySerializer(serializers.Serializer):
    """What the user confirms for the next year; an achievement has no target."""

    target = _value(required=False, allow_null=True)
    deadline = serializers.DateField()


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


class CheckpointBulkSerializer(serializers.Serializer):
    checkpoints = CheckpointInputSerializer(many=True, min_length=1, max_length=18)  # type: ignore[call-arg]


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
    resources = serializers.CharField(
        max_length=500, required=False, allow_null=True, allow_blank=True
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
    checkpoints = CheckpointInputSerializer(many=True, required=False, max_length=18)  # type: ignore[call-arg]


class ObjectiveAchieveSerializer(serializers.Serializer):
    achieved_on = serializers.DateField(required=False, allow_null=True)


class ObjectiveMoveSerializer(serializers.Serializer):
    """A column of the board and the card it goes before; last without one."""

    status = serializers.ChoiceField(choices=[*OPEN_OBJECTIVE, ObjectiveStatus.ACHIEVED])
    before = serializers.UUIDField(required=False, allow_null=True)


class ObjectiveReadingSyncSerializer(serializers.Serializer):
    """A value pushed by a device: `updated_at` is when it was recorded."""

    id = serializers.UUIDField()
    objective = serializers.UUIDField()
    local_date = serializers.DateField()
    value = _value()
    note = serializers.CharField(max_length=280, required=False, allow_null=True, allow_blank=True)
    updated_at = serializers.DateTimeField()


class FollowHabitSerializer(serializers.Serializer):
    id = serializers.UUIDField()
    title = serializers.CharField()
    due = serializers.IntegerField(min_value=0, help_text="Its closed periods in the objective.")
    met = serializers.IntegerField(min_value=0)
    current_streak = serializers.IntegerField(min_value=0)


class FollowRecordSerializer(serializers.Serializer):
    kind = serializers.ChoiceField(choices=RECORD_KINDS)
    title = serializers.CharField()
    local_date = serializers.DateField()
    value = serializers.IntegerField(allow_null=True)
    unit = serializers.CharField(allow_null=True)
    currency = serializers.ChoiceField(choices=Currency.choices, allow_null=True)


class ProjectionSerializer(serializers.Serializer):
    """The day of the target or, when it comes too late, the value on the deadline."""

    date = serializers.DateField(allow_null=True)
    value = _value(allow_null=True)


class ObjectiveProgressSerializer(serializers.Serializer):
    """How an objective goes with what is recorded elsewhere; only to read (flow 27)."""

    habits = FollowHabitSerializer(many=True)
    goals = PlanGoalSerializer(many=True)
    tasks = PlanTasksSerializer()
    savings = PlanSavingsSerializer(allow_null=True)
    last = FollowRecordSerializer(allow_null=True)
    projection = ProjectionSerializer(allow_null=True)
    carried_to = CarriedObjectiveSerializer(allow_null=True)


class TodayMeasureSerializer(serializers.Serializer):
    """An open objective whose value nobody counts, for Today (flow 27)."""

    objective = serializers.UUIDField()
    title = serializers.CharField()
    area = serializers.ChoiceField(choices=LifeAreaKey.choices)
    unit = serializers.ChoiceField(choices=MetricUnit.choices)
    currency = serializers.ChoiceField(choices=Currency.choices, allow_null=True)
    target = _value()
    first_day = serializers.DateField()
    value = _value()
    last_date = serializers.DateField(allow_null=True)


class ObjectiveDropSerializer(serializers.Serializer):
    note = serializers.CharField(max_length=280, required=False, allow_null=True, allow_blank=True)


class ObjectiveReadingInputSerializer(serializers.Serializer):
    local_date = serializers.DateField()
    value = _value()
    note = serializers.CharField(max_length=280, required=False, allow_null=True, allow_blank=True)


class VisionImageUploadSerializer(serializers.Serializer):
    image = serializers.FileField()


class ObjectiveImageUploadSerializer(VisionImageUploadSerializer):
    title = serializers.CharField(max_length=80)
    description = serializers.CharField(max_length=280)


class VisionImageUpdateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=80, required=False)
    description = serializers.CharField(max_length=280, required=False)


class ReviewInputSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=ReviewDecision.choices)
    missing = serializers.ChoiceField(
        choices=ReviewMissing.choices, required=False, allow_null=True
    )
    target_period_start = serializers.DateField(required=False, allow_null=True)
    note = serializers.CharField(max_length=280, required=False, allow_null=True, allow_blank=True)
