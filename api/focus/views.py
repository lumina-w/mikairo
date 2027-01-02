from typing import Any

from django.db import transaction
from django.db.models import F, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, serializers
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from core.concurrency import ensure_not_stale
from core.consent import requires_sensitive_consent
from core.models import lock_change_seq
from core.pagination import StandardCursorPagination
from core.schema import IF_UNMODIFIED_SINCE
from core.time import local_midnight
from focus.models import FocusPreset, FocusSession, FocusStatus
from focus.serializers import (
    BacklogItemInputSerializer,
    BacklogItemUpdateSerializer,
    BacklogOrderSerializer,
    BacklogSerializer,
    BacklogStageInputSerializer,
    CurrentBlockSerializer,
    FocusPresetInputSerializer,
    FocusPresetSerializer,
    FocusPresetUpdateSerializer,
    FocusSessionCreateSerializer,
    FocusSessionSerializer,
    FocusSessionStartedSerializer,
    FocusSessionUpdateSerializer,
    SessionPlanItemSerializer,
)
from focus.services import backlog
from focus.services.plans import plan_of
from focus.services.presets import create_preset, delete_preset, update_preset
from focus.services.sessions import (
    check_preconditions,
    create_session,
    delete_session,
    update_session,
)
from integrations.selectors.calendar import block_in_the_way, startable_block
from tracking.serializers import DateRangeSerializer
from tracking.services.logs import habit_of


def _presets(user: Any):
    return FocusPreset.objects.filter(Q(user=user) | Q(user__isnull=True)).order_by(
        F("user").asc(nulls_first=True), "name", "id"
    )


class FocusPresetListView(generics.ListAPIView):
    serializer_class = FocusPresetSerializer
    queryset = FocusPreset.objects.none()  # schema model; get_queryset scopes by user

    def get_queryset(self):
        return _presets(self.request.user)

    @extend_schema(operation_id="listFocusPresets", tags=["focus"])
    def get(self, request: Request, *args, **kwargs) -> Response:
        return super().get(request, *args, **kwargs)

    @extend_schema(
        operation_id="createFocusPreset",
        tags=["focus"],
        request=FocusPresetInputSerializer,
        responses={201: FocusPresetSerializer},
    )
    def post(self, request: Request) -> Response:
        data = FocusPresetInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        return Response(
            FocusPresetSerializer(create_preset(request.user, data.validated_data)).data, status=201
        )


class FocusPresetDetailView(APIView):
    def _preset(self, request: Request, id: str) -> FocusPreset:
        return get_object_or_404(_presets(request.user), id=id)

    @extend_schema(
        operation_id="updateFocusPreset",
        tags=["focus"],
        parameters=[IF_UNMODIFIED_SINCE],
        request=FocusPresetUpdateSerializer,
        responses={200: FocusPresetSerializer},
    )
    def patch(self, request: Request, id: str) -> Response:
        preset = self._preset(request, id)
        data = FocusPresetUpdateSerializer(data=request.data, partial=True)
        data.is_valid(raise_exception=True)
        ensure_not_stale(request, preset, FocusPresetSerializer(preset).data)
        values = {k: v for k, v in data.validated_data.items() if k != "updated_at"}
        return Response(FocusPresetSerializer(update_preset(preset, values)).data)

    @extend_schema(operation_id="deleteFocusPreset", tags=["focus"], responses={204: None})
    def delete(self, request: Request, id: str) -> Response:
        delete_preset(self._preset(request, id))
        return Response(status=204)


class SessionCursorPagination(StandardCursorPagination):
    ordering = ("-started_at", "-id")


class SessionFilter(serializers.Serializer):
    habit = serializers.UUIDField(required=False)
    label = serializers.UUIDField(required=False)  # type: ignore[assignment]
    status = serializers.ChoiceField(choices=FocusStatus.choices, required=False)


class FocusSessionListView(generics.ListAPIView):
    serializer_class = FocusSessionSerializer
    queryset = FocusSession.objects.none()  # schema model; get_queryset scopes by user
    pagination_class = SessionCursorPagination

    def get_queryset(self):
        user: Any = self.request.user
        dates = DateRangeSerializer(data=self.request.query_params)
        dates.is_valid(raise_exception=True)
        filters = SessionFilter(data=self.request.query_params)
        filters.is_valid(raise_exception=True)
        qs = FocusSession.objects.live().filter(user=user, habit__deleted_at__isnull=True)
        if dates.validated_data.get("from"):
            qs = qs.filter(started_at__gte=local_midnight(user, dates.validated_data["from"]))
        if dates.validated_data.get("to"):
            from datetime import timedelta

            qs = qs.filter(
                started_at__lt=local_midnight(user, dates.validated_data["to"] + timedelta(days=1))
            )
        if filters.validated_data.get("habit"):
            qs = qs.filter(habit_id=filters.validated_data["habit"])
        if filters.validated_data.get("label"):
            qs = qs.filter(habit__label_id=filters.validated_data["label"])
        if filters.validated_data.get("status"):
            qs = qs.filter(status=filters.validated_data["status"])
        else:
            qs = qs.exclude(status=FocusStatus.ABANDONED)
        return qs

    @extend_schema(
        operation_id="listFocusSessions",
        tags=["focus"],
        parameters=[
            OpenApiParameter("from", OpenApiTypes.DATE),
            OpenApiParameter("to", OpenApiTypes.DATE),
            OpenApiParameter("habit", OpenApiTypes.UUID),
            OpenApiParameter("label", OpenApiTypes.UUID),
            OpenApiParameter("status", str, enum=FocusStatus.values),
        ],
    )
    def get(self, request: Request, *args, **kwargs) -> Response:
        return super().get(request, *args, **kwargs)

    @extend_schema(
        operation_id="createFocusSession",
        tags=["focus"],
        request=FocusSessionCreateSerializer,
        responses={201: FocusSessionStartedSerializer, 200: FocusSessionStartedSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request) -> Response:
        data = FocusSessionCreateSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        session, created, suggestion = create_session(request.user, data.validated_data)
        body = FocusSessionStartedSerializer(
            {"session": session, "suggested_event_instance": suggestion}
        ).data
        return Response(body, status=201 if created else 200)


class FocusSessionDetailView(APIView):
    def _session(self, request: Request, id: str, lock: bool = False) -> FocusSession:
        user: Any = request.user
        rows = FocusSession.objects.live()
        if lock:
            rows = rows.select_for_update(of=("self",))
        return get_object_or_404(rows, id=id, user=user, habit__deleted_at__isnull=True)

    @extend_schema(
        operation_id="updateFocusSession",
        tags=["focus"],
        parameters=[IF_UNMODIFIED_SINCE],
        request=FocusSessionUpdateSerializer,
        responses={200: FocusSessionSerializer},
    )
    @requires_sensitive_consent
    def patch(self, request: Request, id: str) -> Response:
        data = FocusSessionUpdateSerializer(data=request.data, partial=True)
        data.is_valid(raise_exception=True)
        values = {k: v for k, v in data.validated_data.items() if k != "updated_at"}
        # The staleness check and the write share one row lock (no lost update).
        with transaction.atomic():
            lock_change_seq()
            session = self._session(request, id, lock=True)
            ensure_not_stale(request, session, FocusSessionSerializer(session).data)
            session = update_session(session, values)
        return Response(FocusSessionSerializer(session).data)

    @extend_schema(operation_id="deleteFocusSession", tags=["focus"], responses={204: None})
    def delete(self, request: Request, id: str) -> Response:
        with transaction.atomic():
            lock_change_seq()
            delete_session(self._session(request, id, lock=True))
        return Response(status=204)


class FocusSessionPlanView(APIView):
    @extend_schema(
        operation_id="getFocusSessionPlan",
        tags=["focus"],
        responses={200: SessionPlanItemSerializer(many=True)},
    )
    def get(self, request: Request, id: str) -> Response:
        user: Any = request.user
        session = get_object_or_404(
            FocusSession.objects.live(), id=id, user=user, habit__deleted_at__isnull=True
        )
        return Response(SessionPlanItemSerializer(plan_of(session), many=True).data)


class CurrentBlockView(APIView):
    @extend_schema(
        operation_id="getCurrentBlock",
        tags=["focus"],
        parameters=[OpenApiParameter("habit", OpenApiTypes.UUID, required=True)],
        responses={200: CurrentBlockSerializer},
    )
    def get(self, request: Request) -> Response:
        habit_id = serializers.UUIDField().run_validation(request.query_params.get("habit"))
        habit = habit_of(request.user, habit_id)
        if habit.link_type != "calendar":
            check_preconditions(request.user, habit)
        instance = startable_block(request.user, habit.calendar_series_id, timezone.now())
        other = block_in_the_way(request.user, instance) if instance is not None else None
        body = {
            "habit": habit.id,
            "instance": instance if other is None else None,
            "overlaps_with": (other.title or other.series.title) if other is not None else None,
        }
        return Response(CurrentBlockSerializer(body).data)


def _backlog_response(body: dict[str, Any], status: int = 200) -> Response:
    return Response(BacklogSerializer(body).data, status=status)


class BacklogView(APIView):
    @extend_schema(
        operation_id="getHabitBacklog", tags=["focus"], responses={200: BacklogSerializer}
    )
    def get(self, request: Request, id: str) -> Response:
        return _backlog_response(backlog.backlog(backlog.backlog_habit(request.user, id)))


class BacklogStageListView(APIView):
    @extend_schema(
        operation_id="createBacklogStage",
        tags=["focus"],
        request=BacklogStageInputSerializer,
        responses={201: BacklogSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        backlog.backlog_habit(request.user, id)  # 404 before the body is read
        data = BacklogStageInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        return _backlog_response(backlog.add_stage(request.user, id, data.validated_data), 201)


class BacklogStageDetailView(APIView):
    @extend_schema(
        operation_id="updateBacklogStage",
        tags=["focus"],
        request=BacklogStageInputSerializer,
        responses={200: BacklogSerializer},
    )
    @requires_sensitive_consent
    def patch(self, request: Request, id: str) -> Response:
        backlog.stage_for(request.user, id)
        data = BacklogStageInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        return _backlog_response(backlog.rename_stage(request.user, id, data.validated_data))

    @extend_schema(
        operation_id="deleteBacklogStage", tags=["focus"], responses={200: BacklogSerializer}
    )
    def delete(self, request: Request, id: str) -> Response:
        return _backlog_response(backlog.delete_stage(request.user, id))


class BacklogItemListView(APIView):
    @extend_schema(
        operation_id="createBacklogItem",
        tags=["focus"],
        request=BacklogItemInputSerializer,
        responses={201: BacklogSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        backlog.backlog_habit(request.user, id)
        data = BacklogItemInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        return _backlog_response(backlog.add_item(request.user, id, data.validated_data), 201)


class BacklogItemDetailView(APIView):
    @extend_schema(
        operation_id="updateBacklogItem",
        tags=["focus"],
        request=BacklogItemUpdateSerializer,
        responses={200: BacklogSerializer},
    )
    @requires_sensitive_consent
    def patch(self, request: Request, id: str) -> Response:
        backlog.item_for(request.user, id)
        data = BacklogItemUpdateSerializer(data=request.data, partial=True)
        data.is_valid(raise_exception=True)
        return _backlog_response(backlog.update_item(request.user, id, data.validated_data))

    @extend_schema(
        operation_id="deleteBacklogItem", tags=["focus"], responses={200: BacklogSerializer}
    )
    def delete(self, request: Request, id: str) -> Response:
        return _backlog_response(backlog.delete_item(request.user, id))


class BacklogOrderView(APIView):
    @extend_schema(
        operation_id="reorderHabitBacklog",
        tags=["focus"],
        request=BacklogOrderSerializer,
        responses={200: BacklogSerializer},
    )
    @requires_sensitive_consent
    def put(self, request: Request, id: str) -> Response:
        backlog.backlog_habit(request.user, id)
        data = BacklogOrderSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        return _backlog_response(backlog.reorder(request.user, id, data.validated_data))
