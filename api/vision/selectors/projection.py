"""Where a measured objective leads at the pace it has (flow 28)."""

from datetime import date, timedelta
from fractions import Fraction
from math import ceil
from typing import Any

from core.enums import MetricDirection, MetricUnit, ObjectiveStatus
from tracking.models import HabitLog
from vision.models import Objective
from vision.services.progress import reached, value_on

MIN_AGE = timedelta(weeks=4)
MIN_VALUES = 2
MAX_PERCENT = 100


def projection_of(objective: Objective, today: date) -> dict[str, Any] | None:
    """The day it reaches its target, or its value on the deadline when that is not enough. None
    without an estimate: too soon, too few values, no change or going the other way."""
    begun = objective.started_on or objective.first_day
    target = objective.target
    if (
        not objective.is_measured
        or target is None
        or objective.status != ObjectiveStatus.ACTIVE
        or today - begun < MIN_AGE
        or today >= objective.deadline
        or _has_savings(objective)
        or _days_with_values(objective, begun, today) < MIN_VALUES
    ):
        return None
    current = value_on(objective, today)
    first: int | None = objective.start_value or 0
    if begun > objective.first_day:
        first = value_on(objective, begun - timedelta(days=1))
    if current is None or first is None or reached(objective, current, target):
        return None
    change = Fraction(current - first, (today - begun).days)
    if change == 0 or (change < 0) != (objective.direction == MetricDirection.DOWN):
        return None
    # Compared before adding them: a tiny change would lead past the last date there is.
    days = ceil((target - current) / change)
    if days <= (objective.deadline - today).days:
        return {"date": today + timedelta(days=days), "value": None}
    value = max(round(current + change * (objective.deadline - today).days), 0)
    if objective.unit == MetricUnit.PERCENT:
        value = min(value, MAX_PERCENT)
    return {"date": None, "value": value}


def _has_savings(objective: Objective) -> bool:
    """Its savings plans say their own date (flow 24)."""
    from plans.services.savings import plans_of

    return bool(plans_of(objective).exists())


def _days_with_values(objective: Objective, begun: date, today: date) -> int:
    if objective.habit_id is None:
        return objective.readings.filter(local_date__range=(begun, today)).count()
    logs = HabitLog.objects.live().filter(
        habit=objective.habit_id, local_date__range=(begun, today)
    )
    return logs.order_by().values("local_date").distinct().count()
