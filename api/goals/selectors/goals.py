from typing import Any

from django.db.models import Prefetch, QuerySet

from goals.models import Goal, GoalMetric
from habits.models import Habit


def goals_for(user: Any) -> QuerySet[Goal]:
    """Live parent goals with their live sub-goals, metrics and linked habit ids."""
    metrics = Prefetch(
        "metrics",
        queryset=GoalMetric.objects.filter(deleted_at__isnull=True),
        to_attr="live_metrics",
    )
    habits = Prefetch(
        "habits", queryset=Habit.objects.live().only("id", "goal_id"), to_attr="live_habits"
    )
    subgoals = Prefetch(
        "subgoals",
        queryset=Goal.objects.live()
        .select_related("category", "user", "subgoal_of")
        .prefetch_related(metrics, habits),
        to_attr="live_subgoals",
    )
    return (
        Goal.objects.live()
        .filter(user=user, subgoal_of__isnull=True)
        .select_related("area", "category", "user", "objective", "parent")
        .prefetch_related(metrics, habits, subgoals)
    )
