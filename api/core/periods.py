"""Period math (R2, R12). Pure functions, no database access.

Weekdays: `week_start_day` is 0..6 with 0 = Monday (Python's `date.weekday()`
numbering); `schedule_days` are ISO 1..7 with 1 = Monday.
"""

import calendar
from datetime import date, timedelta

DAILY, WEEKLY, MONTHLY = "daily", "weekly", "monthly"


def week_start(day: date, week_start_day: int) -> date:
    return day - timedelta(days=(day.weekday() - week_start_day) % 7)


def period_bounds(frequency: str, day: date, week_start_day: int) -> tuple[date, date]:
    """The period of `frequency` that contains `day`."""
    if frequency == DAILY:
        return day, day
    if frequency == WEEKLY:
        start = week_start(day, week_start_day)
        return start, start + timedelta(days=6)
    if frequency == MONTHLY:
        last = calendar.monthrange(day.year, day.month)[1]
        return day.replace(day=1), day.replace(day=last)
    raise ValueError(f"unknown frequency {frequency!r}")


def week_number(start: date) -> int:
    """R12: ISO week number of the fourth day of the user's week."""
    return (start + timedelta(days=3)).isocalendar().week
