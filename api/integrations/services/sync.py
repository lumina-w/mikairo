"""Incremental calendar sync (docs/architecture/calendar-integration.md, R14)."""

import logging
from datetime import datetime, timedelta
from typing import Any

import requests
from django.conf import settings
from django.db import transaction
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime

from core.time import local_midnight
from integrations.models import (
    CalendarConnection,
    CalendarEventInstance,
    CalendarEventSeries,
    CalendarSource,
    CalendarStatus,
    EventStatus,
)
from integrations.providers import get_provider
from integrations.providers.google import ProviderError
from integrations.services.cache import clear_source, prune_unlinked
from integrations.services.links import break_links, changing_events, restore_links
from integrations.services.oauth import access_token
from integrations.signals import calendar_sync_error

logger = logging.getLogger(__name__)
UNAVAILABLE = "calendar_unavailable"


def window(now: datetime | None = None) -> tuple[datetime, datetime]:
    now = now or timezone.now()
    return (
        now - timedelta(days=settings.CALENDAR_WINDOW_PAST_DAYS),
        now + timedelta(days=settings.CALENDAR_WINDOW_FUTURE_DAYS),
    )


def _instant(user: Any, value: dict[str, Any]) -> tuple[datetime | None, bool]:
    if value.get("dateTime"):
        return parse_datetime(value["dateTime"]), False
    if value.get("date"):
        day = parse_date(value["date"])
        if day is None:
            return None, True
        # An all-day event covers the user's local day, not the UTC one.
        return local_midnight(user, day), True
    return None, False


def apply_events(
    source: CalendarSource, events: list[dict[str, Any]], *, full: bool, now: datetime
) -> set[Any]:
    """Upsert series and instances; returns ids of series touched."""
    touched: set[Any] = set()
    start, end = window(now)
    for event in events:
        series_external = event.get("recurringEventId") or event["id"]
        series, _created = CalendarEventSeries.objects.get_or_create(
            source=source,
            external_id=series_external,
            defaults={"user": source.user, "is_recurring": bool(event.get("recurringEventId"))},
        )
        touched.add(series.id)
        if event.get("status") == EventStatus.CANCELLED:
            CalendarEventInstance.objects.filter(series=series, external_id=event["id"]).delete()
            if not event.get("recurringEventId"):
                CalendarEventInstance.objects.filter(series=series).delete()
            continue
        starts, all_day = _instant(source.user, event.get("start", {}))
        ends, _all = _instant(source.user, event.get("end", {}))
        if starts is None or ends is None:
            continue
        title = (event.get("summary") or "")[:500]
        if title and series.title != title:
            series.title = title
        series.last_seen_at = now
        series.save(update_fields=["title", "last_seen_at", "updated_at"])
        if ends < start or starts > end:
            continue
        CalendarEventInstance.objects.update_or_create(
            series=series,
            external_id=event["id"],
            defaults={
                "user": source.user,
                "title": title,
                "start_at": starts,
                "end_at": ends,
                "is_all_day": all_day,
                "status": (
                    event.get("status")
                    if event.get("status") in EventStatus.values
                    else EventStatus.CONFIRMED
                ),
            },
        )
    cached = CalendarEventInstance.objects.filter(series__source=source)
    cached.filter(end_at__lt=start).delete()
    if full:
        # A full sync brings the whole window: what it no longer brings was removed. Series
        # keep their ids, so linked habits survive it (flow 12).
        cached.exclude(external_id__in=[event["id"] for event in events]).delete()
    return touched


def refresh_series_state(source: CalendarSource) -> None:
    """A series with no live instance left in the window is gone (R14)."""
    live = set(
        CalendarEventInstance.objects.filter(series__source=source)
        .exclude(status=EventStatus.CANCELLED)
        .values_list("series_id", flat=True)
    )
    series = list(CalendarEventSeries.objects.filter(source=source))
    gone = [s.id for s in series if s.id not in live and s.is_active]
    back = [s.id for s in series if s.id in live and not s.is_active]
    if gone:
        CalendarEventSeries.objects.filter(id__in=gone).update(
            is_active=False, updated_at=timezone.now()
        )
        break_links(source.user, gone)
    if back:
        CalendarEventSeries.objects.filter(id__in=back).update(
            is_active=True, updated_at=timezone.now()
        )
        restore_links(source.user, back)
    prune_unlinked(source)


def sync_source(source: CalendarSource, token: str, now: datetime) -> None:
    provider = get_provider()
    start, end = window(now)
    result = provider.sync_events(token, source.external_id, source.sync_token, start, end)
    full = not source.sync_token
    if result.full_resync_required:
        result = provider.sync_events(token, source.external_id, "", start, end)
        full = True
    with transaction.atomic():
        known = CalendarEventSeries.objects.filter(source=source).values_list("id", flat=True)
        with changing_events(source.user, list(known), now):
            apply_events(source, result.events, full=full, now=now)
        refresh_series_state(source)
        source.sync_token = result.next_sync_token
        source.save(update_fields=["sync_token", "updated_at"])


def _is_permanent(exc: ProviderError) -> bool:
    """The calendar itself is refused (deleted, or no longer shared): a retry changes nothing."""
    return exc.code == "provider_error" and exc.status is not None and 400 <= exc.status < 500


def _sync_sources(
    sources: list[CalendarSource], token: str, now: datetime
) -> tuple[list[CalendarSource], ProviderError | None]:
    """Sync every source even when one fails; the refused ones and the first temporary failure."""
    refused: list[CalendarSource] = []
    temporary: ProviderError | None = None
    for source in sources:
        try:
            sync_source(source, token, now)
        except requests.RequestException:
            temporary = temporary or ProviderError("provider_error")
        except ProviderError as exc:
            if exc.code == "invalid_grant":  # the whole connection lost its access
                raise
            logger.warning(
                "calendar_source_sync_failed", extra={"code": exc.code, "status": exc.status}
            )
            if _is_permanent(exc):
                refused.append(source)
            else:
                temporary = temporary or exc
    return refused, temporary


def _fail(connection: CalendarConnection, code: str, *, stop: bool, tell: bool) -> None:
    """Keep the stable error code; `stop` waits for a new consent, `tell` notifies once."""
    known = connection.last_error == code
    connection.last_error = code
    if stop:
        connection.status = CalendarStatus.ERROR
    connection.save(update_fields=["last_error", "status", "updated_at"])
    if tell and (stop or not known):
        calendar_sync_error.send(CalendarConnection, connection=connection, code=code)


def sync_connection(connection: CalendarConnection, now: datetime | None = None) -> bool:
    now = now or timezone.now()
    if connection.status != CalendarStatus.ACTIVE:
        return False
    sources = list(connection.sources.filter(included=True))
    try:
        refused, temporary = _sync_sources(sources, access_token(connection), now)
    except ProviderError as exc:
        logger.warning("calendar_sync_failed", extra={"code": exc.code})
        revoked = exc.code == "invalid_grant"
        _fail(connection, exc.code, stop=revoked, tell=revoked)
        if exc.code in ("rate_limited", "provider_error"):
            raise
        return False
    if refused:
        _fail(connection, UNAVAILABLE, stop=len(refused) == len(sources), tell=True)
    elif temporary:
        _fail(connection, temporary.code, stop=False, tell=False)
    if temporary:
        raise temporary
    if refused:
        return False
    connection.last_synced_at = now
    connection.last_error = ""
    connection.save(update_fields=["last_synced_at", "last_error", "updated_at"])
    return True


@transaction.atomic
def set_source_included(source: CalendarSource, included: bool) -> CalendarSource:
    if source.included == included:
        return source
    source.included = included
    if not included:
        clear_source(source)
    source.save(update_fields=["included", "sync_token", "updated_at"])
    if included:
        from integrations.tasks import sync_calendar_connection

        transaction.on_commit(lambda: sync_calendar_connection.delay(str(source.connection_id)))
    return source
