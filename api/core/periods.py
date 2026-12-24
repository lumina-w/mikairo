"""Period math (R2, R12). Pure functions, no database access.

Weekdays: `week_start_day` is 0..6 with 0 = Monday (Python's `date.weekday()`
numbering); `schedule_days` are ISO 1..7 with 1 = Monday.
"""

import calendar
from dataclasses import dataclass
from datetime import date, timedelta

DAILY, WEEKLY, MONTHLY = "daily", "weekly", "monthly"


@dataclass(frozen=True)
class Weeks:
    """The user's week start history (R12, flow 04 decision 3).

    `changes` holds `(effective_on, day)` pairs, oldest first: from
    `effective_on` on, weeks start on `day` (0 = Monday). Days before the first
    pair use its day. The week that contains the day before a later pair ends
    there: a transition week shorter than seven days.
    """

    changes: tuple[tuple[date, int], ...]

    @classmethod
    def fixed(cls, day: int) -> "Weeks":
        return cls(((date.min, day),))

    def _index(self, day: date) -> int:
        index = 0
        for i, (effective_on, _day) in enumerate(self.changes):
            if effective_on <= day:
                index = i
        return index

    def day_on(self, day: date) -> int:
        """The week start day in force on `day`."""
        return self.changes[self._index(day)][1]

    def regime_end(self, day: date) -> date | None:
        """The last day before the next change after `day`, if any."""
        index = self._index(day)
        if index + 1 < len(self.changes):
            return self.changes[index + 1][0] - timedelta(days=1)
        return None

    def regime_start(self, day: date) -> date | None:
        index = self._index(day)
        return self.changes[index][0] if index > 0 else None

    def start(self, day: date) -> date:
        return day - timedelta(days=(day.weekday() - self.day_on(day)) % 7)

    def bounds(self, day: date) -> tuple[date, date]:
        start = self.start(day)
        end = start + timedelta(days=6)
        cut = self.regime_end(day)
        return start, end if cut is None else min(end, cut)


WeekRule = Weeks | int


def as_weeks(rule: WeekRule) -> Weeks:
    return rule if isinstance(rule, Weeks) else Weeks.fixed(rule)


def week_start(day: date, rule: WeekRule) -> date:
    return as_weeks(rule).start(day)


def week_bounds(day: date, rule: WeekRule) -> tuple[date, date]:
    return as_weeks(rule).bounds(day)


def period_bounds(frequency: str, day: date, rule: WeekRule) -> tuple[date, date]:
    """The period of `frequency` that contains `day`."""
    if frequency == DAILY:
        return day, day
    if frequency == WEEKLY:
        return week_bounds(day, rule)
    if frequency == MONTHLY:
        last = calendar.monthrange(day.year, day.month)[1]
        return day.replace(day=1), day.replace(day=last)
    raise ValueError(f"unknown frequency {frequency!r}")


def numbering_day(start: date, end: date | None = None) -> date:
    """R12: the fourth day of a week; a transition week shorter than seven
    days uses its last day, so it belongs to that day's month (flow 04,
    decision 4)."""
    if end is not None and (end - start).days < 6:
        return end
    return start + timedelta(days=3)


def week_number(start: date, end: date | None = None) -> int:
    """R12: ISO week number of the week's numbering day."""
    return numbering_day(start, end).isocalendar().week
