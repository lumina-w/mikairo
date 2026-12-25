from datetime import date, timedelta
from decimal import Decimal

import pytest

from habits.schedule import Slot
from tracking.scoring import (
    APPROVED,
    APPROVED_TARGET,
    EVERY,
    FAILED,
    MINIMUM,
    NINETY_PERCENT,
    PARTIAL,
    TARGET,
    SlotOutcome,
    day_state,
    period_outcome,
    required_for,
    slot_outcome,
)

MON = date(2026, 12, 7)


@pytest.mark.parametrize(
    "value,expected",
    [(0, FAILED), (1999, FAILED), (2000, MINIMUM), (2500, PARTIAL), (3000, TARGET), (4000, TARGET)],
)
def test_positive_day_states(value, expected):
    assert day_state("positive", 2000, 3000, value) == expected


@pytest.mark.parametrize(
    "value,expected",
    [(0, TARGET), (3, TARGET), (4, PARTIAL), (6, MINIMUM), (7, FAILED)],
)
def test_negative_day_states(value, expected):
    # Limit 6, target 3: eating six times a day at most, three ideally.
    assert day_state("negative", 6, 3, value) == expected


def test_minimum_equal_to_target_has_two_states():
    assert day_state("positive", 1, 1, 0) == FAILED
    assert day_state("positive", 1, 1, 1) == TARGET
    assert day_state("negative", 0, 0, 0) == TARGET
    assert day_state("negative", 0, 0, 1) == FAILED


def test_day_slot_outcome():
    slot = Slot(MON, MON, 1)
    assert slot_outcome("positive", 10, 20, slot, {MON: 20}, lambda d: True) == SlotOutcome(1, 1, 1)
    assert slot_outcome("positive", 10, 20, slot, {}, lambda d: True) == SlotOutcome(1, 0, 0)


def test_counted_slot_counts_allowed_days_capped():
    slot = Slot(MON, MON + timedelta(days=6), 2)
    values = {MON + timedelta(days=i): 30 for i in range(7)}
    weekdays = lambda d: d.isoweekday() in (1, 3, 5)  # noqa: E731
    outcome = slot_outcome("positive", 30, 45, slot, values, weekdays)
    assert outcome == SlotOutcome(2, 2, 0)


def test_ninety_percent_rounds_up():
    assert required_for(NINETY_PERCENT, 31) == 28
    assert required_for(NINETY_PERCENT, 90) == 81
    assert required_for(NINETY_PERCENT, 30) == 27
    assert required_for(EVERY, 3) == 3


def test_week_needs_every_due_day():
    two_of_three = [SlotOutcome(1, 1, 0), SlotOutcome(1, 1, 1), SlotOutcome(1, 0, 0)]
    outcome = period_outcome(two_of_three, EVERY)
    assert outcome.state == FAILED and outcome.compliance_pct == Decimal("66.67")
    all_met = [SlotOutcome(1, 1, 1), SlotOutcome(1, 1, 0)]
    assert period_outcome(all_met, EVERY).state == APPROVED
    at_target = [SlotOutcome(1, 1, 1), SlotOutcome(1, 1, 1)]
    assert period_outcome(at_target, EVERY).state == APPROVED_TARGET


def test_month_needs_ninety_percent_of_occurrences():
    days = [SlotOutcome(1, 1, 0)] * 28 + [SlotOutcome(1, 0, 0)] * 3
    assert period_outcome(days, NINETY_PERCENT).state == APPROVED
    days = [SlotOutcome(1, 1, 0)] * 27 + [SlotOutcome(1, 0, 0)] * 4
    assert period_outcome(days, NINETY_PERCENT).state == FAILED


def test_nothing_due_is_not_evaluated():
    assert period_outcome([], EVERY) is None
