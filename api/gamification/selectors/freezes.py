"""The history of the streak freezes of a user (R19, flow 19 decision 10)."""

from typing import Any

from django.db.models import CharField, DateField, DateTimeField, F, QuerySet, UUIDField, Value
from django.db.models.functions import Cast, Coalesce

from gamification.models import FreezeEvent, FreezeStatus, StreakFreeze

FIELDS = ("freeze", "event", "occurred_at", "habit", "date")


def freeze_events(user: Any) -> QuerySet[StreakFreeze, dict[str, Any]]:
    """Newest first: one event when each freeze was obtained and another when it was used."""
    mine = StreakFreeze.objects.filter(user=user).order_by()
    obtained = mine.annotate(
        freeze=F("id"),
        event=Cast(F("source"), CharField()),
        occurred_at=F("purchased_at"),
        habit=Cast(Value(None), UUIDField()),
        date=Cast(Value(None), DateField()),
    ).values(*FIELDS)
    used = (
        mine.filter(status=FreezeStatus.USED)
        .annotate(
            freeze=F("id"),
            event=Value(FreezeEvent.USED.value, output_field=CharField()),
            occurred_at=Coalesce("used_at", "purchased_at", output_field=DateTimeField()),
            habit=F("used_on_habit_id"),
            date=F("used_on_date"),
        )
        .values(*FIELDS)
    )
    # A freeze used at the instant it was obtained still reads as obtained first.
    return obtained.union(used, all=True).order_by("-occurred_at", "-event", "-freeze")
