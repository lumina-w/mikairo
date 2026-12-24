"""Stopwatch endpoints (flow 09)."""

from django.db import transaction
from drf_spectacular.utils import extend_schema
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from core.concurrency import ensure_not_stale
from core.consent import requires_sensitive_consent
from core.models import lock_change_seq
from core.schema import IF_UNMODIFIED_SINCE
from tracking.serializers import (
    StopwatchRunCreateSerializer,
    StopwatchRunSerializer,
    StopwatchRunUpdateSerializer,
    StopwatchStopSerializer,
)
from tracking.services.logs import clamp_updated_at
from tracking.services.stopwatch import (
    current_run,
    discard_run,
    run_of,
    start_run,
    stop_run,
    update_run,
)


class StopwatchRunListView(APIView):
    @extend_schema(
        operation_id="startStopwatch",
        tags=["stopwatch"],
        request=StopwatchRunCreateSerializer,
        responses={201: StopwatchRunSerializer, 200: StopwatchRunSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request) -> Response:
        serializer = StopwatchRunCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        updated_at, _skew = clamp_updated_at(serializer.validated_data["updated_at"])
        run, created = start_run(request.user, serializer.validated_data, updated_at)
        return Response(StopwatchRunSerializer(run).data, status=201 if created else 200)


class StopwatchCurrentView(APIView):
    @extend_schema(
        operation_id="getCurrentStopwatch",
        tags=["stopwatch"],
        responses={200: StopwatchRunSerializer, 204: None},
    )
    def get(self, request: Request) -> Response:
        run = current_run(request.user)
        if run is None:
            return Response(status=204)
        return Response(StopwatchRunSerializer(run).data)


class StopwatchRunDetailView(APIView):
    @extend_schema(
        operation_id="updateStopwatch",
        tags=["stopwatch"],
        parameters=[IF_UNMODIFIED_SINCE],
        request=StopwatchRunUpdateSerializer,
        responses={200: StopwatchRunSerializer},
    )
    @requires_sensitive_consent
    def patch(self, request: Request, id: str) -> Response:
        serializer = StopwatchRunUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        values = {k: v for k, v in serializer.validated_data.items() if k != "updated_at"}
        with transaction.atomic():
            lock_change_seq()
            run = run_of(request.user, id, lock=True)
            ensure_not_stale(request, run, StopwatchRunSerializer(run).data)
            run = update_run(run, values)
        return Response(StopwatchRunSerializer(run).data)


class StopwatchStopView(APIView):
    @extend_schema(
        operation_id="stopStopwatch",
        tags=["stopwatch"],
        request=StopwatchStopSerializer,
        responses={200: StopwatchRunSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        with transaction.atomic():
            lock_change_seq()
            run = run_of(request.user, id, lock=True)
            serializer = StopwatchStopSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            run = stop_run(run, serializer.validated_data)
        return Response(StopwatchRunSerializer(run).data)


class StopwatchDiscardView(APIView):
    @extend_schema(
        operation_id="discardStopwatch",
        tags=["stopwatch"],
        request=None,
        responses={200: StopwatchRunSerializer},
    )
    def post(self, request: Request, id: str) -> Response:
        with transaction.atomic():
            lock_change_seq()
            run = discard_run(run_of(request.user, id, lock=True))
        return Response(StopwatchRunSerializer(run).data)
