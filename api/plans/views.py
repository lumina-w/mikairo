from typing import Any

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from core.consent import requires_sensitive_consent
from core.idempotency import idempotent
from core.schema import IDEMPOTENCY_KEY
from plans.serializers import (
    RoutineCopySerializer,
    RoutineInputSerializer,
    RoutineSerializer,
    RoutineWeekQuerySerializer,
    SavingsMovementInputSerializer,
    SavingsMovementSerializer,
    SavingsMovementUpdateSerializer,
    SavingsPlanInputSerializer,
    SavingsPlanListSerializer,
    SavingsPlanPreviewSerializer,
    SavingsPlanUpdateSerializer,
    SavingsPreviewSerializer,
    TaskInputSerializer,
    TaskListSerializer,
    TaskMoveSerializer,
    TaskOrderSerializer,
    TaskStageInputSerializer,
    TaskUpdateSerializer,
)
from plans.services import routines, savings, tasks
from plans.services.owners import Kind, owner_for
from vision.services.visions import objective_for

LIST = {200: TaskListSerializer}
CREATED = {201: TaskListSerializer}


def _valid(serializer_class: Any, request: Request, **kwargs: Any) -> dict[str, Any]:
    serializer = serializer_class(data=request.data, **kwargs)
    serializer.is_valid(raise_exception=True)
    return dict(serializer.validated_data)


def _out(body: dict[str, Any], status: int = 200) -> Response:
    return Response(TaskListSerializer(body).data, status=status)


def _add_task(kind: Kind, request: Request, id: str) -> Response:
    owner_for(request.user, kind, id)  # 404 before the body is read
    return _out(tasks.add_task(request.user, kind, id, _valid(TaskInputSerializer, request)), 201)


def _add_stage(kind: Kind, request: Request, id: str) -> Response:
    owner_for(request.user, kind, id)
    data = _valid(TaskStageInputSerializer, request)
    return _out(tasks.add_stage(request.user, kind, id, data), 201)


def _reorder(kind: Kind, request: Request, id: str) -> Response:
    owner_for(request.user, kind, id)
    return _out(tasks.reorder(request.user, kind, id, _valid(TaskOrderSerializer, request)))


class CheckpointTasksView(APIView):
    @extend_schema(operation_id="getCheckpointTasks", tags=["plans"], responses=LIST)
    def get(self, request: Request, id: str) -> Response:
        return _out(tasks.list_for(request.user, "checkpoint", id))

    @extend_schema(
        operation_id="createCheckpointTask",
        tags=["plans"],
        request=TaskInputSerializer,
        responses=CREATED,
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        return _add_task("checkpoint", request, id)


class GoalTasksView(APIView):
    @extend_schema(operation_id="getGoalTasks", tags=["plans"], responses=LIST)
    def get(self, request: Request, id: str) -> Response:
        return _out(tasks.list_for(request.user, "goal", id))

    @extend_schema(
        operation_id="createGoalTask",
        tags=["plans"],
        request=TaskInputSerializer,
        responses=CREATED,
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        return _add_task("goal", request, id)


class CheckpointTaskStagesView(APIView):
    @extend_schema(
        operation_id="createCheckpointTaskStage",
        tags=["plans"],
        request=TaskStageInputSerializer,
        responses=CREATED,
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        return _add_stage("checkpoint", request, id)


class GoalTaskStagesView(APIView):
    @extend_schema(
        operation_id="createGoalTaskStage",
        tags=["plans"],
        request=TaskStageInputSerializer,
        responses=CREATED,
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        return _add_stage("goal", request, id)


class CheckpointTaskOrderView(APIView):
    @extend_schema(
        operation_id="reorderCheckpointTasks",
        tags=["plans"],
        request=TaskOrderSerializer,
        responses=LIST,
    )
    @requires_sensitive_consent
    def put(self, request: Request, id: str) -> Response:
        return _reorder("checkpoint", request, id)


class GoalTaskOrderView(APIView):
    @extend_schema(
        operation_id="reorderGoalTasks",
        tags=["plans"],
        request=TaskOrderSerializer,
        responses=LIST,
    )
    @requires_sensitive_consent
    def put(self, request: Request, id: str) -> Response:
        return _reorder("goal", request, id)


class CheckpointTaskMoveView(APIView):
    @extend_schema(
        operation_id="moveTasksToCheckpoint",
        tags=["plans"],
        request=TaskMoveSerializer,
        responses=LIST,
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        owner_for(request.user, "checkpoint", id)
        ids = _valid(TaskMoveSerializer, request)["tasks"]
        return _out(tasks.move_tasks(request.user, id, ids))


class TaskDetailView(APIView):
    @extend_schema(
        operation_id="updateTask", tags=["plans"], request=TaskUpdateSerializer, responses=LIST
    )
    @requires_sensitive_consent
    def patch(self, request: Request, id: str) -> Response:
        tasks.task_for(request.user, id)
        data = _valid(TaskUpdateSerializer, request, partial=True)
        return _out(tasks.update_task(request.user, id, data))

    @extend_schema(operation_id="deleteTask", tags=["plans"], responses=LIST)
    def delete(self, request: Request, id: str) -> Response:
        return _out(tasks.delete_task(request.user, id))


class TaskStageDetailView(APIView):
    @extend_schema(
        operation_id="updateTaskStage",
        tags=["plans"],
        request=TaskStageInputSerializer,
        responses=LIST,
    )
    @requires_sensitive_consent
    def patch(self, request: Request, id: str) -> Response:
        tasks.stage_for(request.user, id)
        data = _valid(TaskStageInputSerializer, request)
        return _out(tasks.rename_stage(request.user, id, data))

    @extend_schema(operation_id="deleteTaskStage", tags=["plans"], responses=LIST)
    def delete(self, request: Request, id: str) -> Response:
        return _out(tasks.delete_stage(request.user, id))


# --------------------------------------------------------------------- routines

WEEK = OpenApiParameter(
    "week", OpenApiTypes.DATE, description="Any day of the week to read; the current one if absent."
)


def _read_routine(kind: Kind, request: Request, id: str) -> Response:
    query = RoutineWeekQuerySerializer(data=request.query_params)
    query.is_valid(raise_exception=True)
    week = query.validated_data.get("week")
    return Response(RoutineSerializer(routines.routine_for(request.user, kind, id, week)).data)


def _save_routine(kind: Kind, request: Request, id: str) -> Response:
    routines.routine_owner(request.user, kind, id)  # 404 before the body is read
    data = _valid(RoutineInputSerializer, request)
    return Response(RoutineSerializer(routines.save_routine(request.user, kind, id, data)).data)


def _copy_routine(kind: Kind, request: Request, id: str) -> Response:
    routines.routine_owner(request.user, kind, id)
    data = _valid(RoutineCopySerializer, request)
    return Response(RoutineSerializer(routines.copy_from(request.user, kind, id, data)).data)


class CheckpointRoutineView(APIView):
    @extend_schema(
        operation_id="getCheckpointRoutine",
        tags=["plans"],
        parameters=[WEEK],
        responses={200: RoutineSerializer},
    )
    def get(self, request: Request, id: str) -> Response:
        return _read_routine("checkpoint", request, id)

    @extend_schema(
        operation_id="saveCheckpointRoutine",
        tags=["plans"],
        request=RoutineInputSerializer,
        responses={200: RoutineSerializer},
    )
    @requires_sensitive_consent
    def put(self, request: Request, id: str) -> Response:
        return _save_routine("checkpoint", request, id)


class GoalRoutineView(APIView):
    @extend_schema(
        operation_id="getGoalRoutine",
        tags=["plans"],
        parameters=[WEEK],
        responses={200: RoutineSerializer},
    )
    def get(self, request: Request, id: str) -> Response:
        return _read_routine("goal", request, id)

    @extend_schema(
        operation_id="saveGoalRoutine",
        tags=["plans"],
        request=RoutineInputSerializer,
        responses={200: RoutineSerializer},
    )
    @requires_sensitive_consent
    def put(self, request: Request, id: str) -> Response:
        return _save_routine("goal", request, id)


class CheckpointRoutineCopyView(APIView):
    @extend_schema(
        operation_id="copyRoutineToCheckpoint",
        tags=["plans"],
        request=RoutineCopySerializer,
        responses={200: RoutineSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        return _copy_routine("checkpoint", request, id)


class GoalRoutineCopyView(APIView):
    @extend_schema(
        operation_id="copyRoutineToGoal",
        tags=["plans"],
        request=RoutineCopySerializer,
        responses={200: RoutineSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        return _copy_routine("goal", request, id)


# --------------------------------------------------------------------- savings


def _savings(body: dict[str, Any], status: int = 200) -> Response:
    return Response(SavingsPlanListSerializer(body).data, status=status)


class SavingsPlanListView(APIView):
    @extend_schema(
        operation_id="getSavingsPlans",
        tags=["plans"],
        responses={200: SavingsPlanListSerializer},
    )
    def get(self, request: Request, id: str) -> Response:
        return _savings(savings.savings_list(objective_for(request.user, id)))

    @extend_schema(
        operation_id="createSavingsPlan",
        tags=["plans"],
        parameters=[IDEMPOTENCY_KEY],
        request=SavingsPlanInputSerializer,
        responses={201: SavingsPlanListSerializer},
    )
    @requires_sensitive_consent
    @idempotent("createSavingsPlan")
    def post(self, request: Request, id: str) -> Response:
        objective = objective_for(request.user, id)
        data = _valid(SavingsPlanInputSerializer, request)
        return _savings(savings.create_plan(objective, data), 201)


class SavingsPlanPreviewView(APIView):
    @extend_schema(
        operation_id="previewSavingsPlan",
        tags=["plans"],
        request=SavingsPlanPreviewSerializer,
        responses={200: SavingsPreviewSerializer},
    )
    def post(self, request: Request, id: str) -> Response:
        objective = objective_for(request.user, id)
        data = _valid(SavingsPlanPreviewSerializer, request)
        return Response(SavingsPreviewSerializer(savings.preview(objective, data)).data)


class SavingsCheckpointsView(APIView):
    @extend_schema(
        operation_id="fillCheckpointsFromSavings",
        tags=["plans"],
        request=None,
        responses={200: SavingsPlanListSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        return _savings(savings.fill_checkpoints(objective_for(request.user, id)))


class SavingsPlanDetailView(APIView):
    @extend_schema(
        operation_id="updateSavingsPlan",
        tags=["plans"],
        request=SavingsPlanUpdateSerializer,
        responses={200: SavingsPlanListSerializer},
    )
    @requires_sensitive_consent
    def patch(self, request: Request, id: str) -> Response:
        plan = savings.plan_for(request.user, id)
        data = _valid(SavingsPlanUpdateSerializer, request, partial=True)
        return _savings(savings.update_plan(plan, data))

    @extend_schema(
        operation_id="deleteSavingsPlan",
        tags=["plans"],
        responses={200: SavingsPlanListSerializer},
    )
    def delete(self, request: Request, id: str) -> Response:
        return _savings(savings.delete_plan(savings.plan_for(request.user, id)))


class SavingsMovementListView(APIView):
    @extend_schema(
        operation_id="listSavingsMovements",
        tags=["plans"],
        responses={200: SavingsMovementSerializer(many=True)},
    )
    def get(self, request: Request, id: str) -> Response:
        rows = savings.movements_of(savings.plan_for(request.user, id))
        return Response(SavingsMovementSerializer(rows, many=True).data)

    @extend_schema(
        operation_id="createSavingsMovement",
        tags=["plans"],
        parameters=[IDEMPOTENCY_KEY],
        request=SavingsMovementInputSerializer,
        responses={201: SavingsMovementSerializer},
    )
    @requires_sensitive_consent
    @idempotent("createSavingsMovement")
    def post(self, request: Request, id: str) -> Response:
        plan = savings.plan_for(request.user, id)
        row = savings.add_movement(plan, _valid(SavingsMovementInputSerializer, request))
        return Response(SavingsMovementSerializer(row).data, status=201)


class SavingsMovementDetailView(APIView):
    @extend_schema(
        operation_id="updateSavingsMovement",
        tags=["plans"],
        request=SavingsMovementUpdateSerializer,
        responses={200: SavingsMovementSerializer},
    )
    @requires_sensitive_consent
    def patch(self, request: Request, id: str) -> Response:
        movement = savings.movement_for(request.user, id)
        data = _valid(SavingsMovementUpdateSerializer, request, partial=True)
        return Response(SavingsMovementSerializer(savings.update_movement(movement, data)).data)

    @extend_schema(operation_id="deleteSavingsMovement", tags=["plans"], responses={204: None})
    def delete(self, request: Request, id: str) -> Response:
        savings.delete_movement(savings.movement_for(request.user, id))
        return Response(status=204)
