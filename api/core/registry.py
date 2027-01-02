"""Hooks other apps register, so `accounts` and `core` never import them.

- Exporters add one section per app to the data export.
- Deletion hooks run right after DELETE /me; purgers before the purge.
- Cleaners run in the daily cleanup task.
"""

from collections.abc import Callable, Collection, Iterable
from datetime import date, datetime
from typing import Any, NamedTuple

Exporter = Callable[[Any], list[dict[str, Any]]]

_exporters: dict[str, Exporter] = {}
_purgers: list[Callable[[Any], None]] = []
_deletion_hooks: list[Callable[[Any], None]] = []
_cleaners: list[Callable[[], int]] = []


def register_exporter(section: str, func: Exporter) -> None:
    _exporters[section] = func


def exporters() -> dict[str, Exporter]:
    return dict(_exporters)


# Files of the export (images), next to its sections: func(user) -> (name, bytes).
FileExporter = Callable[[Any], Iterable[tuple[str, bytes]]]
_file_exporters: list[FileExporter] = []


def register_file_exporter(func: FileExporter) -> None:
    if func not in _file_exporters:
        _file_exporters.append(func)


def file_exporters() -> list[FileExporter]:
    return list(_file_exporters)


def register_purger(func: Callable[[Any], None]) -> None:
    if func not in _purgers:
        _purgers.append(func)


def purgers() -> list[Callable[[Any], None]]:
    return list(_purgers)


def register_deletion_hook(func: Callable[[Any], None]) -> None:
    """Runs right after DELETE /me (revoke integration tokens at once)."""
    if func not in _deletion_hooks:
        _deletion_hooks.append(func)


def deletion_hooks() -> list[Callable[[Any], None]]:
    return list(_deletion_hooks)


# Calendar link validation, provided by `integrations` (module 5). Until it is
# registered, linking a habit to a calendar answers calendar_connection_required.
_calendar_link_validator: Callable[[Any, Any], None] | None = None


def register_calendar_link_validator(func: Callable[[Any, Any], None]) -> None:
    global _calendar_link_validator
    _calendar_link_validator = func


def calendar_link_validator() -> Callable[[Any, Any], None] | None:
    return _calendar_link_validator


# Other active habits whose calendar blocks share time with a series, provided by
# `integrations`: func(user, series_id, exclude_habit_id) -> habit id or None (R14).
_calendar_overlap_finder: Callable[[Any, Any, Any], Any] | None = None


def register_calendar_overlap_finder(func: Callable[[Any, Any, Any], Any]) -> None:
    global _calendar_overlap_finder
    _calendar_overlap_finder = func


def calendar_overlap(user: Any, series_id: Any, exclude: Any = None) -> Any:
    if _calendar_overlap_finder is None:
        return None
    return _calendar_overlap_finder(user, series_id, exclude)


# Local days with a timed event of a series, provided by `integrations`:
# func(user, series_id, start, end, since) -> dates; events over by `since` are left out (R14).
EventDayProvider = Callable[[Any, Any, date, date, datetime | None], set[date]]
_event_day_provider: EventDayProvider | None = None


def register_event_day_provider(func: EventDayProvider) -> None:
    global _event_day_provider
    _event_day_provider = func


def calendar_event_days(
    user: Any, series_id: Any, start: date, end: date, since: datetime | None = None
) -> set[date]:
    if _event_day_provider is None:
        return set()
    return _event_day_provider(user, series_id, start, end, since)


class CalendarBlock(NamedTuple):
    """A timed event of a series."""

    series: Any
    start_at: datetime
    end_at: datetime


# The blocks of some series that have started by `now`, provided by `integrations` (R14).
StartedBlockProvider = Callable[[Any, Collection[Any], datetime], set[CalendarBlock]]
_started_block_provider: StartedBlockProvider | None = None


def register_started_block_provider(func: StartedBlockProvider) -> None:
    global _started_block_provider
    _started_block_provider = func


def started_calendar_blocks(
    user: Any, series_ids: Collection[Any], now: datetime
) -> set[CalendarBlock]:
    if _started_block_provider is None:
        return set()
    return _started_block_provider(user, series_ids, now)


# Daily values of session-tracked habits, provided by `focus` (module 6):
# func(habit, start, end, started_before=None) -> {date: Decimal in the habit unit};
# `started_before` leaves out the sessions that started at that moment or later.
_session_value_provider: Callable[..., dict] | None = None


def register_session_value_provider(func: Callable[..., dict]) -> None:
    global _session_value_provider
    _session_value_provider = func


def session_value_provider() -> Callable[..., dict] | None:
    return _session_value_provider


def register_cleaner(func: Callable[[], int]) -> None:
    if func not in _cleaners:
        _cleaners.append(func)


def cleaners() -> list[Callable[[], int]]:
    return list(_cleaners)
