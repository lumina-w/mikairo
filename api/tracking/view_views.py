"""Today, Week, Calendar and offline sync endpoints."""

from datetime import date as date_type
from datetime import timedelta
from typing import Any

from django.utils.translation import gettext_lazy as _
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework.exceptions import NotFound
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from core.errors import field_error
from core.idempotency import idempotent
from core.periods import MONTHLY, WEEKLY, period_bounds
from core.schema import IDEMPOTENCY_KEY
from core.time import local_today
from tracking.selectors.views import (
    day_habit_view,
    day_view,
    month_view,
    today_view,
    trend_view,
    week_view,
)
from tracking.services.sync import encode_cursor, pull, push
from tracking.view_serializers import (
    CalendarDaySerializer,
    CalendarMonthSerializer,
    CalendarTrendSerializer,
    MonthQuerySerializer,
    SyncPullQuerySerializer,
    SyncPullResponseSerializer,
    SyncPushRequestSerializer,
    SyncPushResponseSerializer,
    TodayHabitSerializer,
    TodayQuerySerializer,
    TodaySerializer,
    TrendQuerySerializer,
    WeekQuerySerializer,
    WeekSerializer,
)


def ensure_day_in_reach(user: Any, day: date_type) -> None:
    """Today and its details go up to the end of the current week, or tomorrow when it ends today."""
    today = local_today(user)
    if day > max(today + timedelta(days=1), user.weeks.bounds(today)[1]):
        raise field_error("date", "out_of_range", _("At most the last day of this week."))


class TodayView(APIView):
    @extend_schema(
        operation_id="getToday",
        tags=["views"],
        parameters=[OpenApiParameter("date", OpenApiTypes.DATE)],
        responses={200: TodaySerializer},
    )
    def get(self, request: Request) -> Response:
        user: Any = request.user
        query = TodayQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        day = query.validated_data.get("date")
        if day is not None:
            ensure_day_in_reach(user, day)
        return Response(TodaySerializer(today_view(user, day)).data)


class WeekView(APIView):
    @extend_schema(
        operation_id="getWeek",
        tags=["views"],
        parameters=[OpenApiParameter("start", OpenApiTypes.DATE)],
        responses={200: WeekSerializer},
    )
    def get(self, request: Request) -> Response:
        user: Any = request.user
        query = WeekQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        start = query.validated_data.get("start") or user.weeks.start(local_today(user))
        if user.weeks.start(start) != start:
            raise field_error("start", "not_week_start", _("Must be the first day of a week."))
        return Response(WeekSerializer(week_view(user, start)).data)


class CalendarMonthView(APIView):
    @extend_schema(
        operation_id="getCalendarMonth",
        tags=["views"],
        parameters=[
            OpenApiParameter("year", OpenApiTypes.INT, required=True),
            OpenApiParameter("month", OpenApiTypes.INT, required=True),
        ],
        responses={200: CalendarMonthSerializer},
    )
    def get(self, request: Request) -> Response:
        query = MonthQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        data = month_view(request.user, query.validated_data["year"], query.validated_data["month"])
        return Response(CalendarMonthSerializer(data).data)


class CalendarDayView(APIView):
    @extend_schema(
        operation_id="getCalendarDay",
        tags=["views"],
        parameters=[OpenApiParameter("date", OpenApiTypes.DATE, OpenApiParameter.PATH)],
        responses={200: CalendarDaySerializer},
    )
    def get(self, request: Request, date: Any) -> Response:
        return Response(CalendarDaySerializer(day_view(request.user, date)).data)


class CalendarDayHabitView(APIView):
    @extend_schema(
        operation_id="getCalendarDayHabit",
        tags=["views"],
        parameters=[
            OpenApiParameter("date", OpenApiTypes.DATE, OpenApiParameter.PATH),
            OpenApiParameter("id", OpenApiTypes.UUID, OpenApiParameter.PATH),
        ],
        responses={200: TodayHabitSerializer},
    )
    def get(self, request: Request, date: Any, id: Any) -> Response:
        ensure_day_in_reach(request.user, date)
        line = day_habit_view(request.user, date, id)
        if line is None:
            raise NotFound
        return Response(TodayHabitSerializer(line).data)


class CalendarTrendView(APIView):
    @extend_schema(
        operation_id="getCalendarTrend",
        tags=["views"],
        parameters=[
            OpenApiParameter("period", str, required=True, enum=["week", "month"]),
            OpenApiParameter("date", OpenApiTypes.DATE),
        ],
        responses={200: CalendarTrendSerializer},
    )
    def get(self, request: Request) -> Response:
        user: Any = request.user
        query = TrendQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        frequency = WEEKLY if query.validated_data["period"] == "week" else MONTHLY
        today = local_today(user)
        day = query.validated_data.get("date") or today
        if not date_type(2020, 1, 1) <= day <= period_bounds(frequency, today, user.weeks)[1]:
            raise field_error("date", "out_of_range", _("From 2020 to the current period."))
        return Response(CalendarTrendSerializer(trend_view(user, frequency, day)).data)


class SyncPushView(APIView):
    throttle_scope = "sync"

    @extend_schema(
        operation_id="pushSync",
        tags=["sync"],
        parameters=[IDEMPOTENCY_KEY],
        request=SyncPushRequestSerializer,
        responses={200: SyncPushResponseSerializer},
    )
    @idempotent("pushSync")
    def post(self, request: Request) -> Response:
        from core.models import committed_change_seq

        body = SyncPushRequestSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        results = push(request.user, body.validated_data["operations"])
        return Response(
            SyncPushResponseSerializer(
                {"results": results, "cursor": encode_cursor(committed_change_seq())}
            ).data
        )


class SyncPullView(APIView):
    throttle_scope = "sync"

    @extend_schema(
        operation_id="pullSync",
        tags=["sync"],
        parameters=[
            OpenApiParameter("cursor", OpenApiTypes.STR),
            OpenApiParameter("limit", OpenApiTypes.INT),
        ],
        responses={200: SyncPullResponseSerializer},
    )
    def get(self, request: Request) -> Response:
        query = SyncPullQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        data = pull(request.user, query.validated_data.get("cursor"), query.validated_data["limit"])
        return Response(SyncPullResponseSerializer(data).data)
