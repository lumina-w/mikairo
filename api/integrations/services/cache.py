"""What the calendar cache keeps when a calendar stops counting (flow 12, decision 2)."""

from typing import Any

from django.utils import timezone

from integrations.models import CalendarEventInstance, CalendarEventSeries, CalendarSource
from integrations.services.links import break_links, changing_events, linked_habit_ids


def prune_unlinked(source: CalendarSource) -> None:
    """Inactive series no habit links to are not kept."""
    inactive = list(
        CalendarEventSeries.objects.filter(source=source, is_active=False).values_list(
            "id", flat=True
        )
    )
    linked = linked_habit_ids(inactive)
    CalendarEventSeries.objects.filter(id__in=[i for i in inactive if i not in linked]).delete()


def clear_source(source: CalendarSource) -> list[Any]:
    """Drop the events of a calendar but keep, inactive, the series habits link to.

    Their habits are flagged (R14); a later sync of the same calendar finds the
    same series by external id, revives them and clears the flag.
    """
    series = list(CalendarEventSeries.objects.filter(source=source).values_list("id", flat=True))
    with changing_events(source.user, series):
        CalendarEventInstance.objects.filter(series__source=source).delete()
    CalendarEventSeries.objects.filter(id__in=series).update(
        is_active=False, updated_at=timezone.now()
    )
    break_links(source.user, series)
    prune_unlinked(source)
    source.sync_token = ""  # nosec B105 - clears the sync cursor
    return series
