"""Day states and period approval (ADR 0019 section 4). Pure functions.

Values are integers in the habit's base unit. A negative habit's `minimum`
is its limit and its `target` is at or below the limit.
"""

from collections.abc import Callable, Collection, Iterable
from dataclasses import dataclass
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal

from habits.schedule import Slot

POSITIVE, NEGATIVE = "positive", "negative"
FAILED, MINIMUM, PARTIAL, TARGET = "failed", "minimum", "partial", "target"
APPROVED, APPROVED_TARGET = "approved", "approved_target"
EVERY, NINETY_PERCENT = "every", "ninety_percent"


def day_state(kind: str, minimum: int, target: int, value: int) -> str:
    """One of failed, minimum (the limit for a negative habit), partial and target."""
    if kind == NEGATIVE:
        if value > minimum:
            return FAILED
        if value <= target:
            return TARGET
        return MINIMUM if value == minimum else PARTIAL
    if value < minimum:
        return FAILED
    if value >= target:
        return TARGET
    return MINIMUM if value == minimum else PARTIAL


@dataclass(frozen=True)
class SlotOutcome:
    required: int
    met: int
    at_target: int


def slot_outcome(
    kind: str,
    minimum: int,
    target: int,
    slot: Slot,
    values: dict[date, int],
    allowed: Callable[[date], bool],
    frozen: Collection[date] = (),
) -> SlotOutcome:
    """Occurrences of a slot that reached the minimum and the target.

    A day slot is its one day. A counted slot counts its allowed days that
    reached each level, capped at the occurrences it requires. A `frozen` day
    counts as met, never at the target (flow 19: it keeps the week alive).
    """
    days = [slot.start + timedelta(days=i) for i in range((slot.end - slot.start).days + 1)]
    if slot.start != slot.end:
        days = [d for d in days if allowed(d)]
    states = [day_state(kind, minimum, target, values.get(d, 0)) for d in days]
    met = sum(1 for d, s in zip(days, states, strict=True) if s != FAILED or d in frozen)
    at_target = sum(1 for s in states if s == TARGET)
    return SlotOutcome(slot.required, min(met, slot.required), min(at_target, slot.required))


@dataclass(frozen=True)
class PeriodOutcome:
    state: str
    due: int
    met: int
    at_target: int
    compliance_pct: Decimal


def required_for(rule: str, due: int) -> int:
    """Every occurrence, or 90% of them rounded up (31 needs 28, 90 needs 81)."""
    return due if rule == EVERY else (9 * due + 9) // 10


def period_outcome(outcomes: Iterable[SlotOutcome], rule: str) -> PeriodOutcome | None:
    """Above the day: approved when the rule holds, at target when it holds at target too."""
    items = list(outcomes)
    due = sum(o.required for o in items)
    if due == 0:
        return None
    met = sum(o.met for o in items)
    at_target = sum(o.at_target for o in items)
    needed = required_for(rule, due)
    if at_target >= needed:
        state = APPROVED_TARGET
    elif met >= needed:
        state = APPROVED
    else:
        state = FAILED
    pct = (Decimal(met * 100) / Decimal(due)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return PeriodOutcome(state, due, met, at_target, pct)


def is_approved(state: str) -> bool:
    return state in (MINIMUM, PARTIAL, TARGET, APPROVED, APPROVED_TARGET)
