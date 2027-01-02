"""When a habit is due (ADR 0019 section 3). Pure functions, no database access.

A habit's due occurrences are grouped in **slots**:

- day-specific forms (daily, biweekly and monthly on set days) have one slot
  per due day, each requiring one occurrence;
- counted forms have one slot per period: a week requiring `times_per_period`
  occurrences on its chosen weekdays, a month requiring them on any day
  (flow 23), or a calendar quarter requiring one.

Slots start on the habit's start date (a shorter first period) and stop at
its recurrence end. Weekdays: `week_start_day` is 0..6 with 0 = Monday, or
the user's `Weeks` history (flow 04); `schedule_days` are ISO 1..7 with
1 = Monday.
"""

import calendar
import math
from collections.abc import Iterator, Sequence
from dataclasses import dataclass
from datetime import date, timedelta

from core.periods import WeekRule, as_weeks, week_start

DAILY, WEEKLY, BIWEEKLY, MONTHLY, QUARTERLY = (
    "daily",
    "weekly",
    "biweekly",
    "monthly",
    "quarterly",
)
WEEKDAYS, NTH_WEEKDAY, MONTH_DAYS = "weekdays", "nth_weekday", "month_days"
ANY_DAY = "any_day"
NEVER, ON_DATE, AFTER_COUNT, ONCE = "never", "on_date", "after_count", "once"
LAST_WEEK = 5
ALL_DAYS = (1, 2, 3, 4, 5, 6, 7)
SHORT_MONTH_DAY = 28  # month days above it need the "last day" confirmation

# Horizons of the evaluation (PeriodResult.horizon).
DAY, WEEK, MONTH, QUARTER = "day", "week", "month", "quarter"
YEAR = "year"  # only a report covers it: no habit is evaluated on a year
BIWEEKLY_HORIZON = "biweekly"

# The horizons each frequency is evaluated on, its own first (the primary one,
# which pays coins, takes freezes and drives milestones). Day rows exist only
# for the forms with due days.
HORIZONS = {
    DAILY: (DAY, WEEK, MONTH, QUARTER),
    WEEKLY: (WEEK, MONTH, QUARTER),
    BIWEEKLY: (BIWEEKLY_HORIZON, DAY, MONTH, QUARTER),
    MONTHLY: (MONTH, DAY, QUARTER),
    QUARTERLY: (QUARTER,),
}
# Streaks are kept per streak horizon; a biweekly period counts two weeks.
STREAK_OF = {DAY: DAY, WEEK: WEEK, BIWEEKLY_HORIZON: WEEK, MONTH: MONTH, QUARTER: QUARTER}
STREAK_STEP = {BIWEEKLY_HORIZON: 2}


def is_counted(frequency: str, monthly_mode: str | None) -> bool:
    """Whether the form asks for a number of days in its period instead of set days."""
    return frequency in (WEEKLY, QUARTERLY) or (frequency == MONTHLY and monthly_mode == ANY_DAY)


def primary_horizon(frequency: str) -> str:
    return HORIZONS[frequency][0]


@dataclass(frozen=True)
class Schedule:
    frequency: str
    start_date: date
    week_start_day: WeekRule = 0
    schedule_days: tuple[int, ...] = ()
    times_per_period: int | None = None
    monthly_mode: str | None = None
    nth_week: int | None = None
    month_days: tuple[int, ...] = ()
    recurrence_end: str = NEVER
    end_date: date | None = None
    end_count: int | None = None
    # The days with an event of a calendar habit, which replace the chosen ones (R14).
    due_days: frozenset[date] | None = None

    @property
    def counted(self) -> bool:
        return is_counted(self.frequency, self.monthly_mode)

    @property
    def days(self) -> tuple[int, ...]:
        return tuple(sorted(set(self.schedule_days))) or ALL_DAYS


@dataclass(frozen=True)
class Slot:
    start: date
    end: date
    required: int


def month_bounds(day: date) -> tuple[date, date]:
    last = calendar.monthrange(day.year, day.month)[1]
    return day.replace(day=1), day.replace(day=last)


def quarter_bounds(day: date) -> tuple[date, date]:
    first_month = 3 * ((day.month - 1) // 3) + 1
    start = date(day.year, first_month, 1)
    return start, month_bounds(date(day.year, first_month + 2, 1))[1]


def first_occurrence(schedule: Schedule) -> date:
    """The first chosen weekday on or after the start date (biweekly anchor)."""
    day = schedule.start_date
    while day.isoweekday() not in schedule.days:
        day += timedelta(days=1)
    return day


def biweekly_start(schedule: Schedule, day: date) -> date:
    """Start of the two-week window containing `day`, aligned on the first
    occurrence; after a week start change, on the first new week (flow 04)."""
    weeks = as_weeks(schedule.week_start_day)
    first = first_occurrence(schedule)
    since = weeks.regime_start(day)
    anchor = weeks.start(first) if since is None or first >= since else since
    offset = (weeks.start(day) - anchor).days // 7
    return anchor + timedelta(weeks=offset - offset % 2)


def biweekly_bounds(schedule: Schedule, day: date) -> tuple[date, date]:
    """A biweekly window; the one holding a transition week ends with it."""
    weeks = as_weeks(schedule.week_start_day)
    start = biweekly_start(schedule, day)
    end = start + timedelta(days=13)
    cut = weeks.regime_end(day)
    return start, end if cut is None else min(end, cut)


def horizon_bounds(
    horizon: str, day: date, week_start_day: WeekRule, anchor: Schedule | None = None
) -> tuple[date, date]:
    """The calendar period of `horizon` containing `day`; biweekly needs its schedule."""
    if horizon == BIWEEKLY_HORIZON:
        if anchor is None:
            raise ValueError("biweekly periods need the schedule they are anchored on")
        return biweekly_bounds(anchor, day)
    if horizon == DAY:
        return day, day
    if horizon == WEEK:
        return as_weeks(week_start_day).bounds(day)
    if horizon == MONTH:
        return month_bounds(day)
    if horizon == QUARTER:
        return quarter_bounds(day)
    if horizon == YEAR:
        return date(day.year, 1, 1), date(day.year, 12, 31)
    raise ValueError(f"unknown horizon {horizon!r}")


def effective_month_days(schedule: Schedule, day: date) -> set[int]:
    """Chosen month days, a day the month lacks moved to its last day."""
    last = calendar.monthrange(day.year, day.month)[1]
    return {min(d, last) for d in schedule.month_days}


def _monthly_match(schedule: Schedule, day: date) -> bool:
    if schedule.monthly_mode == ANY_DAY:
        return True
    if schedule.monthly_mode == MONTH_DAYS:
        return day.day in effective_month_days(schedule, day)
    if day.isoweekday() not in schedule.days:
        return False
    if schedule.monthly_mode == NTH_WEEKDAY:
        if schedule.nth_week == LAST_WEEK:
            return day.month != (day + timedelta(days=7)).month
        return (day.day - 1) // 7 + 1 == schedule.nth_week
    return True


def matches(schedule: Schedule, day: date) -> bool:
    """Whether `day` is a planned day, start and end aside."""
    if schedule.due_days is not None:
        return day in schedule.due_days
    if schedule.frequency == QUARTERLY:
        return True
    if schedule.frequency == MONTHLY:
        return _monthly_match(schedule, day)
    if day.isoweekday() not in schedule.days:
        return False
    if schedule.frequency == BIWEEKLY:
        return biweekly_start(schedule, day) == week_start(day, schedule.week_start_day)
    return True


def _last_day(schedule: Schedule) -> date | None:
    if schedule.recurrence_end == ON_DATE:
        return schedule.end_date
    return None


def _count_limit(schedule: Schedule) -> int | None:
    if schedule.recurrence_end == ONCE:
        return 1
    if schedule.recurrence_end == AFTER_COUNT:
        return schedule.end_count
    return None


def _weekly_required(schedule: Schedule, first: date, last: date) -> int:
    """`times_per_period`, prorated in a week shorter than seven days: a transition week
    (flow 04, decision 4) or the habit's first week, from its start date (flow 06, R2)."""
    times = schedule.times_per_period or 1
    days = (last - first).days + 1
    if days >= 7:
        return times
    return max(1, math.ceil(times * days / 7))


def _monthly_required(schedule: Schedule, first: date, last: date) -> int:
    """`times_per_period`, prorated in the habit's first month (flow 23, decision 12)."""
    times = schedule.times_per_period or 1
    return max(1, math.ceil(times * ((last - first).days + 1) / last.day))


def _raw_slots(schedule: Schedule, through: date, cap: date | None) -> Iterator[Slot]:
    """Slots starting up to `through`; a counted period is cut at `cap`."""
    day = schedule.start_date
    if schedule.frequency == WEEKLY:
        weeks = as_weeks(schedule.week_start_day)
        while day <= through:
            week_first, week_last = weeks.bounds(day)
            end = week_last if cap is None else min(week_last, cap)
            allowed = sum(
                1
                for i in range((end - day).days + 1)
                if (day + timedelta(days=i)).isoweekday() in schedule.days
            )
            required = min(_weekly_required(schedule, max(week_first, day), week_last), allowed)
            if required:
                yield Slot(day, end, required)
            day = end + timedelta(days=1)
    elif schedule.frequency == MONTHLY and schedule.counted:
        while day <= through:
            month_last = month_bounds(day)[1]
            end = month_last if cap is None else min(month_last, cap)
            required = _monthly_required(schedule, day, month_last)
            yield Slot(day, end, min(required, (end - day).days + 1))
            day = end + timedelta(days=1)
    elif schedule.frequency == QUARTERLY:
        while day <= through:
            end = quarter_bounds(day)[1]
            if cap is not None:
                end = min(end, cap)
            yield Slot(day, end, 1)
            day = end + timedelta(days=1)
    else:
        while day <= through:
            if matches(schedule, day):
                yield Slot(day, day, 1)
            day += timedelta(days=1)


def segmented_slots(
    segments: Sequence[tuple[Schedule, date | None]], through: date
) -> Iterator[tuple[int, Slot]]:
    """Slots of consecutive configuration segments, as (segment index, slot).

    Each segment is a schedule starting where its configuration takes effect
    and the last day it covers (None for the current one). The recurrence end
    belongs to the habit, so the first schedule's is applied across segments.
    """
    if not segments:
        return
    last = _last_day(segments[0][0])
    remaining = _count_limit(segments[0][0])
    for index, (schedule, segment_end) in enumerate(segments):
        cap = segment_end
        if last is not None:
            cap = last if cap is None else min(cap, last)
        upto = through if cap is None else min(through, cap)
        for slot in _raw_slots(schedule, upto, cap):
            if remaining is not None:
                if remaining <= 0:
                    return
                slot = Slot(slot.start, slot.end, min(slot.required, remaining))
                remaining -= slot.required
            yield index, slot


def slots(schedule: Schedule, through: date) -> Iterator[Slot]:
    """Slots starting from the start date to `through`, honoring the recurrence end."""
    for _index, slot in segmented_slots([(schedule, None)], through):
        yield slot


def slot_on(schedule: Schedule, day: date) -> Slot | None:
    """The slot covering `day`: its due day, or the open period of a counted form."""
    for slot in slots(schedule, day):
        if slot.start <= day <= slot.end:
            return slot
    return None


def ended(schedule: Schedule, today: date) -> bool:
    """Every slot has closed before `today`: the recurrence is over."""
    last = _last_day(schedule)
    if last is not None and last < today:
        return True
    limit = _count_limit(schedule)
    if limit is None:
        return False
    used = 0
    for slot in slots(schedule, today):
        used += slot.required
        if slot.end >= today:
            return False
    return used >= limit
