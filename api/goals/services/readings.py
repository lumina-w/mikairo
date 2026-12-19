"""Readings of outcome metrics (flow 14, step 2 and decision 4)."""

from typing import Any

from django.db import transaction
from django.utils.translation import gettext_lazy as _

from core.enums import GoalStatus, MetricKind, MetricUnit
from core.errors import ApiError, ErrorCode
from core.models import lock_change_seq
from core.time import local_today
from goals.models import Goal, GoalMetric, MetricReading
from goals.services.progress import refresh_goal
from habits.services.rules import Errors

MAX_PERCENT = 100


def _goal_not_open() -> ApiError:
    return ApiError(422, ErrorCode.GOAL_NOT_OPEN, _("That goal is closed."))


def metric_for(user: Any, metric_id: Any) -> GoalMetric:
    metric = (
        GoalMetric.objects.filter(
            user=user, id=metric_id, deleted_at__isnull=True, goal__deleted_at__isnull=True
        )
        .select_related("goal", "goal__user")
        .first()
    )
    if metric is None:
        raise ApiError(404, ErrorCode.NOT_FOUND, _("Not found."))
    return metric


def reading_for(user: Any, reading_id: Any) -> MetricReading:
    reading = (
        MetricReading.objects.filter(
            user=user,
            id=reading_id,
            metric__deleted_at__isnull=True,
            metric__goal__deleted_at__isnull=True,
        )
        .select_related("metric__goal__user")
        .first()
    )
    if reading is None:
        raise ApiError(404, ErrorCode.NOT_FOUND, _("Not found."))
    return reading


def _lock_goal(metric: GoalMetric) -> None:
    """Lock the parent goal's row, as closing does: a reading and a close never
    interleave, and the one-value-a-day check is serialized."""
    lock_change_seq()  # before the row lock (ADR 0013, lock order)
    goal = metric.goal
    Goal.objects.select_for_update().filter(id=goal.subgoal_of_id or goal.id).first()
    goal.refresh_from_db(fields=["status"])


def _check_outcome(metric: GoalMetric) -> None:
    if metric.kind != MetricKind.OUTCOME:
        raise ApiError(
            422, ErrorCode.METRIC_NOT_OUTCOME, _("Process metrics are computed from the habits.")
        )
    if metric.goal.status != GoalStatus.ACTIVE:
        raise _goal_not_open()


@transaction.atomic
def record_reading(metric: GoalMetric, data: dict[str, Any]) -> tuple[MetricReading, bool]:
    """One value per metric and day: the same day replaces it. True when created."""
    _lock_goal(metric)
    _check_outcome(metric)
    goal = metric.goal
    day = data["local_date"]
    errors = Errors()
    if not goal.first_day <= day <= min(goal.deadline, local_today(goal.user)):
        errors.add(
            "local_date",
            "outside_goal",
            _("Choose a day from the goal's first day to its deadline, up to today."),
        )
    if metric.unit == MetricUnit.PERCENT and data["value"] > MAX_PERCENT:
        errors.add("value", "max_value", _("Percentages go up to 100."))
    errors.raise_if_any()
    note = (data.get("note") or "").strip() or None
    reading = MetricReading.objects.filter(metric=metric, local_date=day, is_start=False).first()
    created = reading is None
    if reading is None:
        reading = MetricReading(user=goal.user, metric=metric, local_date=day)
    reading.value, reading.note = data["value"], note
    reading.save()
    refresh_goal(goal)
    return reading, created


@transaction.atomic
def delete_reading(reading: MetricReading) -> None:
    if reading.is_start:
        raise ApiError(409, ErrorCode.READING_IS_START, _("The starting value cannot be deleted."))
    _lock_goal(reading.metric)
    _check_outcome(reading.metric)
    goal = reading.metric.goal
    reading.delete()
    refresh_goal(goal)
