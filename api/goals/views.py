from typing import Any

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, serializers
from rest_framework.request import Request
from rest_framework.response import Response

from core.concurrency import ensure_not_stale
from core.consent import requires_sensitive_consent
from core.enums import GoalHorizon, GoalStatus
from core.errors import ApiError, ErrorCode
from core.idempotency import idempotent
from core.schema import IF_UNMODIFIED_SINCE, OPTIONAL_IDEMPOTENCY_KEY
from core.time import local_today
from gamification.models import GoalLock
from goals.models import Goal, GoalMetric, MetricReading
from goals.selectors.goals import goals_for
from goals.selectors.history import metric_history
from goals.serializers import (
    GoalArchiveSerializer,
    GoalCreateSerializer,
    GoalLockSerializer,
    GoalMetricSerializer,
    GoalSerializer,
    GoalUpdateSerializer,
    MetricDayValueSerializer,
    MetricInputSerializer,
    MetricReadingSerializer,
    MetricUpdateSerializer,
    ReadingInputSerializer,
)
from goals.services.closing import archive_goal, close_by_user, unarchive_goal
from goals.services.goals import (
    add_metric,
    create_goal,
    delete_goal,
    delete_metric,
    goal_for,
    period_bounds,
    update_goal,
    update_metric,
)
from goals.services.readings import delete_reading, metric_for, reading_for, record_reading


class GoalFilterSerializer(serializers.Serializer):
    horizon = serializers.ChoiceField(choices=GoalHorizon.choices, required=False)
    period_start = serializers.DateField(required=False)
    status = serializers.ListField(
        child=serializers.ChoiceField(choices=GoalStatus.choices), required=False
    )


def _goal_out(user: Any, goal: Goal) -> dict:
    """A parent goal, or the parent of a sub-goal: the contract returns whole goals."""
    target = goal.subgoal_of_id or goal.id
    return dict(GoalSerializer(goals_for(user).get(id=target)).data)


class GoalListView(generics.ListAPIView):
    serializer_class = GoalSerializer
    queryset = Goal.objects.none()  # schema model; get_queryset scopes by user
    pagination_class = None

    def get_queryset(self):
        user: Any = self.request.user
        params = GoalFilterSerializer(data=self.request.query_params)
        params.is_valid(raise_exception=True)
        qs = goals_for(user)
        horizon = params.validated_data.get("horizon")
        start = params.validated_data.get("period_start")
        if horizon:
            qs = qs.filter(horizon=horizon)
        if start:
            qs = qs.filter(period_start=start)
        status = params.validated_data.get("status")
        if status:
            # A list of every period: the newest goals first.
            return qs.filter(status__in=status).order_by("-period_start", "horizon")
        if not horizon and not start:
            today = local_today(user)
            current = [period_bounds(user, h, today)[0] for h in GoalHorizon.values]
            qs = qs.filter(period_start__in=current, period_end__gte=today)
        return qs.order_by("period_start", "horizon")

    @extend_schema(
        operation_id="listGoals",
        tags=["goals"],
        parameters=[
            OpenApiParameter("horizon", str, enum=GoalHorizon.values),
            OpenApiParameter(
                "period_start", str, description="First day of the period (YYYY-MM-DD)."
            ),
            OpenApiParameter("status", str, many=True, enum=GoalStatus.values),
        ],
    )
    def get(self, request: Request, *args, **kwargs) -> Response:
        return super().get(request, *args, **kwargs)

    @extend_schema(
        operation_id="createGoal",
        tags=["goals"],
        parameters=[OPTIONAL_IDEMPOTENCY_KEY],
        request=GoalCreateSerializer,
        responses={201: GoalSerializer},
    )
    @requires_sensitive_consent
    @idempotent("createGoal", required=False)
    def post(self, request: Request) -> Response:
        serializer = GoalCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        goal = create_goal(request.user, serializer.validated_data)
        return Response(_goal_out(request.user, goal), status=201)


class GoalDetailView(generics.GenericAPIView):
    serializer_class = GoalSerializer

    def _goal(self, id: str) -> Goal:
        return goal_for(self.request.user, id)

    @extend_schema(operation_id="getGoal", tags=["goals"], responses={200: GoalSerializer})
    def get(self, request: Request, id: str) -> Response:
        return Response(_goal_out(request.user, self._goal(id)))

    @extend_schema(
        operation_id="updateGoal",
        tags=["goals"],
        parameters=[IF_UNMODIFIED_SINCE],
        request=GoalUpdateSerializer,
        responses={200: GoalSerializer},
    )
    @requires_sensitive_consent
    def patch(self, request: Request, id: str) -> Response:
        goal = self._goal(id)
        serializer = GoalUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        ensure_not_stale(request, goal, _goal_out(request.user, goal))
        update_goal(goal, serializer.validated_data)
        return Response(_goal_out(request.user, goal))

    @extend_schema(operation_id="deleteGoal", tags=["goals"], responses={204: None})
    def delete(self, request: Request, id: str) -> Response:
        delete_goal(self._goal(id))
        return Response(status=204)


class GoalMetricListView(generics.GenericAPIView):
    serializer_class = GoalMetricSerializer

    @extend_schema(
        operation_id="createGoalMetric",
        tags=["goals"],
        request=MetricInputSerializer,
        responses={201: GoalMetricSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        goal = goal_for(request.user, id)
        serializer = MetricInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        metric = add_metric(goal, serializer.validated_data)
        return Response(GoalMetricSerializer(metric).data, status=201)


class GoalMetricDetailView(generics.GenericAPIView):
    serializer_class = GoalMetricSerializer

    def _metric(self, id: str) -> GoalMetric:
        user: Any = self.request.user
        metric = (
            GoalMetric.objects.filter(
                user=user,
                id=id,
                deleted_at__isnull=True,
                goal__deleted_at__isnull=True,
            )
            .select_related("goal", "goal__user")
            .first()
        )
        if metric is None:
            raise ApiError(404, ErrorCode.NOT_FOUND)
        return metric

    @extend_schema(
        operation_id="updateGoalMetric",
        tags=["goals"],
        parameters=[IF_UNMODIFIED_SINCE],
        request=MetricUpdateSerializer,
        responses={200: GoalMetricSerializer},
    )
    @requires_sensitive_consent
    def patch(self, request: Request, id: str) -> Response:
        metric = self._metric(id)
        serializer = MetricUpdateSerializer(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        ensure_not_stale(request, metric, dict(GoalMetricSerializer(metric).data))
        data = {k: v for k, v in serializer.validated_data.items() if k != "updated_at"}
        return Response(GoalMetricSerializer(update_metric(metric, data)).data)

    @extend_schema(operation_id="deleteGoalMetric", tags=["goals"], responses={204: None})
    def delete(self, request: Request, id: str) -> Response:
        delete_metric(self._metric(id))
        return Response(status=204)


class GoalLockListView(generics.ListAPIView):
    serializer_class = GoalLockSerializer
    queryset = GoalLock.objects.none()  # schema model; get_queryset scopes by user
    pagination_class = None

    def get_queryset(self):
        user: Any = self.request.user
        return GoalLock.objects.filter(user=user, repurchased_at__isnull=True)

    @extend_schema(operation_id="listGoalLocks", tags=["goals"])
    def get(self, request: Request, *args, **kwargs) -> Response:
        return super().get(request, *args, **kwargs)


class GoalCloseView(generics.GenericAPIView):
    serializer_class = GoalSerializer

    @extend_schema(
        operation_id="closeGoal", tags=["goals"], request=None, responses={200: GoalSerializer}
    )
    def post(self, request: Request, id: str) -> Response:
        goal = close_by_user(goal_for(request.user, id))
        return Response(_goal_out(request.user, goal))


class GoalArchiveView(generics.GenericAPIView):
    serializer_class = GoalSerializer

    @extend_schema(
        operation_id="archiveGoal",
        tags=["goals"],
        request=GoalArchiveSerializer,
        responses={200: GoalSerializer},
    )
    def post(self, request: Request, id: str) -> Response:
        goal = goal_for(request.user, id)
        serializer = GoalArchiveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        archive_goal(goal, serializer.validated_data.get("habits") or [])
        return Response(_goal_out(request.user, goal))


class GoalUnarchiveView(generics.GenericAPIView):
    serializer_class = GoalSerializer

    @extend_schema(
        operation_id="unarchiveGoal", tags=["goals"], request=None, responses={200: GoalSerializer}
    )
    def post(self, request: Request, id: str) -> Response:
        goal = unarchive_goal(goal_for(request.user, id))
        return Response(_goal_out(request.user, goal))


class MetricHistoryView(generics.GenericAPIView):
    serializer_class = MetricDayValueSerializer
    pagination_class = None

    @extend_schema(
        operation_id="listMetricHistory",
        tags=["goals"],
        responses={200: MetricDayValueSerializer(many=True)},
    )
    def get(self, request: Request, id: str) -> Response:
        rows = metric_history(metric_for(request.user, id))
        return Response(MetricDayValueSerializer(rows, many=True).data)


class MetricReadingListView(generics.GenericAPIView):
    serializer_class = MetricReadingSerializer
    queryset = MetricReading.objects.none()  # schema model; get_queryset scopes by user
    pagination_class = None

    @extend_schema(
        operation_id="listMetricReadings",
        tags=["goals"],
        responses={200: MetricReadingSerializer(many=True)},
    )
    def get(self, request: Request, id: str) -> Response:
        metric = metric_for(request.user, id)
        rows = metric.readings.order_by("-local_date", "is_start", "-created_at")
        return Response(MetricReadingSerializer(rows, many=True).data)

    @extend_schema(
        operation_id="recordMetricReading",
        tags=["goals"],
        request=ReadingInputSerializer,
        responses={200: MetricReadingSerializer, 201: MetricReadingSerializer},
    )
    @requires_sensitive_consent
    def post(self, request: Request, id: str) -> Response:
        metric = metric_for(request.user, id)
        serializer = ReadingInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reading, created = record_reading(metric, serializer.validated_data)
        return Response(MetricReadingSerializer(reading).data, status=201 if created else 200)


class MetricReadingDetailView(generics.GenericAPIView):
    serializer_class = MetricReadingSerializer

    @extend_schema(operation_id="deleteMetricReading", tags=["goals"], responses={204: None})
    def delete(self, request: Request, id: str) -> Response:
        delete_reading(reading_for(request.user, id))
        return Response(status=204)
