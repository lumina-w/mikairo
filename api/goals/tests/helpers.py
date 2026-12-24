"""Builders for tests that need a goal (calendar habits require one, flow 13)."""

from typing import Any

from core.time import local_today
from goals.models import Goal
from goals.services.goals import period_bounds


def make_goal(user: Any, subcategory: Any, horizon: str = "monthly") -> Goal:
    """An open goal of the current period in the area of `subcategory`."""
    start, end = period_bounds(user, horizon, local_today(user))
    return Goal.objects.create(
        user=user,
        horizon=horizon,
        period_start=start,
        period_end=end,
        first_day=start,
        deadline=end,
        area_id=subcategory.category.area_id,
        title="Meta de prueba",
        why="Para probar",
        verification="Las pruebas",
    )
