"""The calendar in the data export (flow 05, decision 2). Tokens, sync tokens
and provider ids of the calendars are never exported."""

from typing import Any

from integrations.models import (
    CalendarConnection,
    CalendarEventInstance,
    CalendarEventSeries,
    CalendarSource,
)


def export_connections(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(c.id),
            "provider": c.provider,
            "account_email": c.account_email,
            "scopes": ";".join(c.scopes or []),
            "status": c.status,
            "last_synced_at": c.last_synced_at,
            "created_at": c.created_at,
        }
        for c in CalendarConnection.objects.filter(user=user)
    ]


def export_calendars(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(s.id),
            "connection": str(s.connection_id),
            "name": s.name,
            "is_primary": s.is_primary,
            "included": s.included,
        }
        for s in CalendarSource.objects.filter(user=user)
    ]


def export_event_series(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(s.id),
            "calendar": str(s.source_id),
            "title": s.title,
            "recurrence": s.recurrence or "",
            "is_recurring": s.is_recurring,
            "is_active": s.is_active,
        }
        for s in CalendarEventSeries.objects.filter(user=user)
    ]


def export_events(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(e.id),
            "series": str(e.series_id),
            "title": e.title,
            "start_at": e.start_at,
            "end_at": e.end_at,
            "is_all_day": e.is_all_day,
            "status": e.status,
        }
        for e in CalendarEventInstance.objects.filter(user=user)
    ]
