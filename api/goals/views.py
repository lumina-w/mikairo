from typing import Any

from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, serializers
from rest_framework.request import Request
from rest_framework.response import Response

from core.concurrency import ensure_not_stale
from core.enums import GoalHorizon
from core.errors import ApiError, ErrorCode
from core.schema import IF_UNMODIFIED_SINCE
from core.time import local_today
from goals.models import Goal, GoalMetric
from goals.selectors.goals import goals_for
from goals.serializers import (
    GoalCreateSerializer,
    GoalLockSerializer,
    GoalMetricSerializer,
    GoalSerializer,
    GoalUpdateSerializer,
    MetricInputSerializer,
    MetricUpdateSerializer,
)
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


class GoalFilterSerializer(serializers.Serializer):
    horizon = serializers.ChoiceField(choices=GoalHorizon.choices, required=False)
    period_start = serializers.DateField(required=False)


def _goal_out(user: Any, goal: Goal) -> dict:
    """A parent goal, or the parent of a sub-goal: the contract returns whole goals."""
    target = goal.subgoal_of_id or goal.id
    return dict(GoalSerializer(goals_for(user).get(id=target)).data)


class GoalListView(generics.ListAPIView):
    serializer_class = GoalSerializer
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
        ],
    )
    def get(self, request: Request, *args, **kwargs) -> Response:
        return super().get(request, *args, **kwargs)

    @extend_schema(
        operation_id="createGoal",
        tags=["goals"],
        request=GoalCreateSerializer,
        responses={201: GoalSerializer},
    )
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
    pagination_class = None

    def get_queryset(self):
        from gamification.models import GoalLock

        user: Any = self.request.user
        return GoalLock.objects.filter(user=user, repurchased_at__isnull=True)

    @extend_schema(operation_id="listGoalLocks", tags=["goals"])
    def get(self, request: Request, *args, **kwargs) -> Response:
        return super().get(request, *args, **kwargs)
