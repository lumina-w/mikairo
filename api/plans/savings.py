"""The arithmetic of a savings plan (flow 24, R36). Pure functions, no database access.

A plan is a run of periods from its first day to its deadline. Each one asks for a
contribution, rounded up to an amount that is easy to transfer, and what is recorded in it
changes the next ones.
"""

import calendar
from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from datetime import date, timedelta
from itertools import islice, takewhile

from core.enums import Currency, SavingsFrequency, SavingsState
from core.periods import Weeks

# What contributions round up to (decision 4): 1,000 COP, stored in pesos, and 1 USD, in cents.
ROUND_TO: dict[str, int] = {Currency.COP: 1_000, Currency.USD: 100}
# Periods that must have closed before a date is projected (decision 10), and how far it looks.
MIN_CLOSED = 2
MAX_PROJECTED = 520


@dataclass(frozen=True)
class Terms:
    """What the user agreed with themselves."""

    total: int
    starting: int
    currency: str
    frequency: str
    day: int
    first_day: date
    deadline: date


@dataclass(frozen=True)
class Period:
    start: date
    end: date
    due_on: date


@dataclass(frozen=True)
class Figures:
    saved: int
    missing: int
    # What the current period asks for, and what it already has.
    contribution: int
    contributed: int
    pending: int
    next_contribution: int
    due_on: date | None
    periods_left: int
    balance: int
    state: str
    projected_on: date | None


def round_up(amount: int, parts: int, unit: int) -> int:
    """`amount / parts`, rounded up to a multiple of `unit`."""
    size = parts * unit
    return -(-amount // size) * unit


def _bounds(terms: Terms, weeks: Weeks, day: date) -> tuple[date, date]:
    if terms.frequency == SavingsFrequency.MONTHLY:
        last = calendar.monthrange(day.year, day.month)[1]
        return day.replace(day=1), day.replace(day=last)
    start, end = weeks.bounds(day)
    if terms.frequency == SavingsFrequency.BIWEEKLY:
        end = weeks.bounds(end + timedelta(days=1))[1]
    return start, end


def _due_on(terms: Terms, start: date, end: date) -> date:
    """The chosen day of the period. A month without it uses its last one."""
    if terms.frequency == SavingsFrequency.MONTHLY:
        return start.replace(day=min(terms.day, end.day))
    return min(start + timedelta(days=(terms.day - start.isoweekday()) % 7), end)


def periods(terms: Terms, weeks: Weeks) -> Iterator[Period]:
    """Every period from the first day on, past the deadline too: a projection goes there."""
    day = terms.first_day
    while True:
        start, end = _bounds(terms, weeks, day)
        yield Period(max(start, terms.first_day), end, max(_due_on(terms, start, end), day))
        day = end + timedelta(days=1)


def planned_periods(terms: Terms, weeks: Weeks) -> list[Period]:
    return list(takewhile(lambda p: p.start <= terms.deadline, periods(terms, weeks)))


def figures(
    terms: Terms, weeks: Weeks, movements: Iterable[tuple[date, int]], today: date
) -> Figures:
    rows = list(movements)
    unit = ROUND_TO[terms.currency]
    spans = planned_periods(terms, weeks)
    count = len(spans)
    over = today > terms.deadline
    index = sum(1 for p in spans if p.end < today)  # the current period, or the first one
    closed = count if over else index
    saved = terms.starting + sum(amount for _day, amount in rows)
    missing = max(terms.total - saved, 0)

    contribution = contributed = pending = following = left = 0
    due_on = None
    base = saved
    if not over:
        current = spans[index]
        in_period = [amount for day, amount in rows if day >= current.start]
        base = saved - sum(in_period)
        left = count - index
        short = max(terms.total - base, 0)
        contribution = min(round_up(short, left, unit), short)
        contributed = sum(amount for amount in in_period if amount > 0)
        pending = min(max(contribution - contributed, 0), missing)
        due_on = min(current.due_on, terms.deadline)
        if left > 1:
            rest = missing - pending
            following = min(round_up(rest, left - 1, unit), rest)

    step = round_up(terms.total - terms.starting, count, unit)
    low = min(terms.starting + closed * step, terms.total)
    high = low if over else min(low + step, terms.total)
    balance = min(saved - low, 0) or max(saved - high, 0)
    return Figures(
        saved=saved,
        missing=missing,
        contribution=contribution,
        contributed=contributed,
        pending=pending,
        next_contribution=following,
        due_on=due_on,
        periods_left=left,
        balance=balance,
        state=_state(terms, missing, balance, today),
        projected_on=_projected_on(
            terms, weeks, missing, base - terms.starting, closed, contributed > 0, today
        ),
    )


def _state(terms: Terms, missing: int, balance: int, today: date) -> str:
    if missing == 0:
        return SavingsState.COMPLETE
    if today > terms.deadline:
        return SavingsState.OVERDUE
    if today < terms.first_day:
        return SavingsState.NOT_STARTED
    if balance == 0:
        return SavingsState.ON_TIME
    return SavingsState.AHEAD if balance > 0 else SavingsState.BEHIND


def _projected_on(
    terms: Terms,
    weeks: Weeks,
    missing: int,
    put_aside: int,
    closed: int,
    has_current: bool,
    today: date,
) -> date | None:
    """When it would be complete at the average of the closed periods (decision 10)."""
    if closed < MIN_CLOSED or missing == 0 or put_aside <= 0:
        return None
    needed = -(-missing * closed // put_aside) + (1 if has_current else 0)
    if needed > MAX_PROJECTED:
        return None
    ahead = (p for p in periods(terms, weeks) if p.end >= today)
    return max(next(islice(ahead, needed - 1, None)).due_on, today)


def expected_on(terms: Terms, weeks: Weeks, now: Figures, day: date, today: date) -> int:
    """What the plan would have at the end of `day`, following it from now on."""
    value = now.saved
    if now.due_on is None:
        return value
    coming = [p for p in planned_periods(terms, weeks) if p.end >= today]
    for number, period in enumerate(coming):
        if min(period.due_on, terms.deadline) > day:
            break
        value += now.pending if number == 0 else now.next_contribution
    return min(value, max(terms.total, now.saved))
