from datetime import date
from typing import Any

from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from core.errors import field_error
from core.pagination import StandardCursorPagination
from reports.models import Report, ReportHorizon
from reports.serializers import ReportFilterSerializer, ReportListItemSerializer, ReportSerializer
from reports.services.builder import is_period_start
from reports.services.reports import preview

HORIZON = OpenApiParameter("horizon", str, OpenApiParameter.PATH, enum=ReportHorizon.values)
PERIOD_START = OpenApiParameter("period_start", OpenApiTypes.DATE, OpenApiParameter.PATH)


class ReportCursorPagination(StandardCursorPagination):
    ordering = ("-period_start", "-id")


def _horizon(horizon: str) -> str:
    if horizon not in ReportHorizon.values:
        raise field_error("horizon", "invalid_choice", _("Choose week, month or quarter."))
    return horizon


def _report(request: Request, horizon: str, period_start: date) -> Report:
    user: Any = request.user
    _horizon(horizon)
    if not is_period_start(user, horizon, period_start):
        raise field_error(
            "period_start", "invalid", _("That day does not start a period of this horizon.")
        )
    return get_object_or_404(Report, user=user, horizon=horizon, period_start=period_start)


class ReportListView(generics.ListAPIView):
    serializer_class = ReportListItemSerializer
    pagination_class = ReportCursorPagination

    def get_queryset(self):
        user: Any = self.request.user
        filters = ReportFilterSerializer(data=self.request.query_params)
        filters.is_valid(raise_exception=True)
        return Report.objects.filter(user=user, horizon=filters.validated_data["horizon"])

    @extend_schema(
        operation_id="listReports",
        tags=["reports"],
        parameters=[
            OpenApiParameter(
                "horizon", str, OpenApiParameter.QUERY, required=True, enum=ReportHorizon.values
            )
        ],
    )
    def get(self, request: Request, *args: Any, **kwargs: Any) -> Response:
        return super().get(request, *args, **kwargs)


class ReportDetailView(APIView):
    @extend_schema(
        operation_id="getReport",
        tags=["reports"],
        parameters=[HORIZON, PERIOD_START],
        responses={200: ReportSerializer},
    )
    def get(self, request: Request, horizon: str, period_start: date) -> Response:
        return Response(ReportSerializer(_report(request, horizon, period_start)).data)


class CurrentReportView(APIView):
    @extend_schema(
        operation_id="getCurrentReport",
        tags=["reports"],
        parameters=[HORIZON],
        responses={200: ReportSerializer},
    )
    def get(self, request: Request, horizon: str) -> Response:
        user: Any = request.user
        return Response(ReportSerializer(preview(user, _horizon(horizon))).data)


class ReportReadView(APIView):
    @extend_schema(
        operation_id="readReport",
        tags=["reports"],
        parameters=[HORIZON, PERIOD_START],
        request=None,
        responses={200: ReportSerializer},
    )
    def post(self, request: Request, horizon: str, period_start: date) -> Response:
        report = _report(request, horizon, period_start)
        if report.read_at is None:
            report.read_at = timezone.now()
            report.save(update_fields=["read_at", "updated_at"])
        return Response(ReportSerializer(report).data)
