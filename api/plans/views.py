from typing import Any

from drf_spectacular.utils import extend_schema
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from core.consent import requires_sensitive_consent
from plans.serializers import (
    TaskInputSerializer,
    TaskListSerializer,
    TaskMoveSerializer,
    TaskOrderSerializer,
    TaskStageInputSerializer,
    TaskUpdateSerializer,
)
from plans.services import tasks
from plans.services.owners import Kind, owner_for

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
