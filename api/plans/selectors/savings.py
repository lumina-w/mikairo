"""The contributions Today shows (flow 24, step 3)."""

from datetime import date
from typing import Any

from core.enums import OPEN_OBJECTIVE, SavingsState
from plans.models import SavingsPlan
from plans.savings import Figures
from plans.services.savings import with_figures

SHOWN = (SavingsState.AHEAD, SavingsState.BEHIND, SavingsState.ON_TIME)


def _line(plan: SavingsPlan, now: Figures) -> dict[str, Any]:
    return {
        "plan": plan.id,
        "name": plan.name,
        "objective": plan.objective_id,
        "objective_title": plan.objective.title,
        "area": plan.objective.area.key,
        "currency": plan.objective.currency,
        "amount": now.pending,
        "due_on": now.due_on,
    }


def savings_of_day(user: Any, day: date, today: date) -> dict[str, list[dict[str, Any]]]:
    """`contributions`: what each running plan still asks for, from its day until the period
    has it or ends. `savings`: every running plan, to put money in or take it out on any day
    (flow 27). Only today: a past period no longer asks for anything (decision 6)."""
    if day != today:
        return {"contributions": [], "savings": []}
    plans = (
        SavingsPlan.objects.filter(
            user=user,
            deleted_at__isnull=True,
            objective__deleted_at__isnull=True,
            objective__status__in=OPEN_OBJECTIVE,
            first_day__lte=today,
            deadline__gte=today,
        )
        .select_related("objective__area")
        .order_by("objective_id", "created_at")
    )
    rows = with_figures(user, list(plans), today)
    due = [
        _line(plan, now)
        for plan, now in rows
        if now.state in SHOWN and now.pending and now.due_on and now.due_on <= today
    ]
    return {
        "contributions": sorted(due, key=lambda line: (line["due_on"], line["name"])),
        "savings": [
            {**_line(plan, now), "saved": now.saved, "total": plan.total, "state": now.state}
            for plan, now in rows
        ],
    }
