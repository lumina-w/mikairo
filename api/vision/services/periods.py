"""Periods of the vision: half-years, quarters and the planning window (R33)."""

from datetime import date, timedelta

from core.enums import CheckpointSpan, GoalHorizon

# Days before a period starts when what comes from its checkpoint can be created.
WINDOW_DAYS: dict[str, int] = {
    CheckpointSpan.HALF_YEAR: 3,
    CheckpointSpan.QUARTER: 3,
    GoalHorizon.QUARTERLY: 3,
    GoalHorizon.MONTHLY: 3,
    GoalHorizon.WEEKLY: 2,
}
SPAN_MONTHS: dict[str, int] = {CheckpointSpan.HALF_YEAR: 6, CheckpointSpan.QUARTER: 3}


def span_bounds(span: str, start: date) -> tuple[date, date] | None:
    """The period of `span` that starts on `start`, or None when none does."""
    months = SPAN_MONTHS[span]
    if start.day != 1 or (start.month - 1) % months:
        return None
    after = date(start.year + (start.month + months > 12), (start.month + months - 1) % 12 + 1, 1)
    return start, after - timedelta(days=1)


def opens_on(kind: str, period_start: date) -> date:
    return period_start - timedelta(days=WINDOW_DAYS[kind])


def quarter_bounds(year: int, quarter: int) -> tuple[date, date]:
    after = date(year + (quarter == 4), quarter * 3 % 12 + 1, 1)
    return date(year, quarter * 3 - 2, 1), after - timedelta(days=1)


def quarter_of(day: date) -> tuple[int, int]:
    return day.year, (day.month - 1) // 3 + 1


def quarter_before(day: date) -> tuple[int, int]:
    """The quarter that closed last on `day`."""
    year, quarter = quarter_of(day)
    return (year - 1, 4) if quarter == 1 else (year, quarter - 1)
