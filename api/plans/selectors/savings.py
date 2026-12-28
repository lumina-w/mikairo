"""The contributions Today shows (flow 24, step 3)."""

from datetime import date
from itertools import groupby
from typing import Any

from core.enums import ObjectiveStatus, SavingsState
from plans.models import SavingsPlan
from plans.services.savings import with_figures

SHOWN = (SavingsState.AHEAD, SavingsState.BEHIND, SavingsState.ON_TIME)


def contributions_of_day(user: Any, day: date, today: date) -> list[dict[str, Any]]:
    """What each running plan still asks for, from its day until the period has it or ends.
    Only today: a past period no longer asks for anything (decision 6)."""
    if day != today:
        return []
    plans = (
        SavingsPlan.objects.filter(
            user=user,
            deleted_at__isnull=True,
            objective__deleted_at__isnull=True,
            objective__status=ObjectiveStatus.ACTIVE,
            first_day__lte=today,
            deadline__gte=today,
        )
        .select_related("objective__area", "objective__user")
        .order_by("objective_id", "created_at")
    )
    lines = []
    for _id, rows in groupby(plans, key=lambda p: p.objective_id):
        group = list(rows)
        objective = group[0].objective
        for plan, now in with_figures(objective, group, today):
            if now.state in SHOWN and now.pending and now.due_on and now.due_on <= today:
                lines.append(
                    {
                        "plan": plan.id,
                        "name": plan.name,
                        "objective": objective.id,
                        "objective_title": objective.title,
                        "area": objective.area.key,
                        "currency": objective.currency,
                        "amount": now.pending,
                        "due_on": now.due_on,
                    }
                )
    return sorted(lines, key=lambda line: (line["due_on"], line["name"]))
