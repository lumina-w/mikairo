"""Periods of the vision: half-years, quarters, months, the planning window (R33) and what an ended or
started period no longer takes (R32, R34)."""

from datetime import date, datetime, timedelta
from typing import Any

from django.utils.translation import gettext_lazy as _

from core.enums import CheckpointSpan, GoalHorizon
from core.errors import ApiError, ErrorCode
from core.time import local_today

# Days before a period starts when what comes from its checkpoint can be created.
WINDOW_DAYS: dict[str, int] = {
    CheckpointSpan.HALF_YEAR: 3,
    CheckpointSpan.QUARTER: 3,
    CheckpointSpan.MONTH: 3,
    GoalHorizon.QUARTERLY: 3,
    GoalHorizon.MONTHLY: 3,
    GoalHorizon.WEEKLY: 2,
}
# An objective of the quarter is created at least 48 hours before the quarter starts (R34), so
# its last whole day is three days before the first one of the quarter.
QUARTER_NOTICE_DAYS = 3
SPAN_MONTHS: dict[str, int] = {
    CheckpointSpan.HALF_YEAR: 6,
    CheckpointSpan.QUARTER: 3,
    CheckpointSpan.MONTH: 1,
}
# The year needs a checkpoint in each period of these spans, of any objective (R33).
REQUIRED_SPANS = (CheckpointSpan.QUARTER, CheckpointSpan.MONTH)


def span_bounds(span: str, start: date) -> tuple[date, date] | None:
    """The period of `span` that starts on `start`, or None when none does."""
    months = SPAN_MONTHS[span]
    if start.day != 1 or (start.month - 1) % months:
        return None
    after = date(start.year + (start.month + months > 12), (start.month + months - 1) % 12 + 1, 1)
    return start, after - timedelta(days=1)


def opens_on(kind: str, period_start: date) -> date:
    return period_start - timedelta(days=WINDOW_DAYS[kind])


def quarter_closes_on(period_start: date) -> date:
    """The last day an objective of the quarter that starts on `period_start` can be created."""
    return period_start - timedelta(days=QUARTER_NOTICE_DAYS)


def ensure_year_open(vision: Any, at: datetime | None = None) -> None:
    """A year that ended is only read (R32). `at` is when a device made the change (R30)."""
    if vision.year < local_today(vision.user, at).year:
        raise ApiError(
            409, ErrorCode.VISION_YEAR_CLOSED, _("That year has ended: it can only be read.")
        )


def quarter_bounds(year: int, quarter: int) -> tuple[date, date]:
    after = date(year + (quarter == 4), quarter * 3 % 12 + 1, 1)
    return date(year, quarter * 3 - 2, 1), after - timedelta(days=1)


def quarter_of(day: date) -> tuple[int, int]:
    return day.year, (day.month - 1) // 3 + 1


def quarter_before(day: date) -> tuple[int, int]:
    """The quarter that closed last on `day`."""
    year, quarter = quarter_of(day)
    return (year - 1, 4) if quarter == 1 else (year, quarter - 1)
