from typing import Any

from django.db.models import Count, Prefetch, Q, QuerySet

from core.enums import LinkType, MeasureUnit
from core.time import local_today
from habits.models import Habit, HabitConfigVersion, HabitHorizon


def with_details(qs: QuerySet[Habit], user: Any) -> QuerySet[Habit]:
    """Prefetches every HabitSerializer reads, so a list costs a fixed number of queries."""
    today = local_today(user)
    return (
        qs.select_related("user")
        .annotate(reminders_total=Count("reminders"))
        .prefetch_related(
            Prefetch(
                "config_versions",
                queryset=HabitConfigVersion.objects.filter(effective_from__gt=today).order_by(
                    "effective_from"
                ),
                to_attr="future_versions",
            ),
            Prefetch(
                "horizons",
                queryset=HabitHorizon.objects.order_by("-start_date"),
                to_attr="recent_horizons",
            ),
            Prefetch("streaks", to_attr="all_streaks"),
        )
    )


def habits_for(user: Any) -> QuerySet[Habit]:
    return with_details(Habit.objects.live().filter(user=user), user).order_by(
        "sort_order", "created_at", "id"
    )


def filter_habits(qs: QuerySet[Habit], params: Any) -> QuerySet[Habit]:
    if params.get("status"):
        qs = qs.filter(status=params["status"])
    if params.get("kind"):
        qs = qs.filter(kind=params["kind"])
    if params.get("link_type"):
        qs = qs.filter(link_type=params["link_type"])
    if params.get("timed"):
        timed = Q(link_type=LinkType.FREE) & (
            Q(unit=MeasureUnit.MINUTES) | Q(extra_unit=MeasureUnit.MINUTES)
        )
        qs = qs.filter(timed) if params["timed"] == "true" else qs.exclude(timed)
    if params.get("area"):
        qs = qs.filter(subcategory__category__area__key=params["area"])
    if params.get("category"):
        qs = qs.filter(subcategory__category__key=params["category"])
    if params.get("subcategory"):
        qs = qs.filter(subcategory_id=params["subcategory"])
    if params.get("label"):
        qs = qs.filter(label_id=params["label"])
    if params.get("search"):
        qs = qs.filter(Q(title__icontains=params["search"]))
    return qs
