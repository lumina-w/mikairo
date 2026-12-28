"""The arithmetic of a savings plan (flow 24, R36)."""

from dataclasses import replace
from datetime import date

import pytest

from core.periods import Weeks
from plans.savings import Terms, expected_on, figures, planned_periods, round_up

MONDAYS = Weeks.fixed(0)

GUITAR = Terms(
    total=2_400_000,
    starting=0,
    currency="cop",
    frequency="monthly",
    day=15,
    first_day=date(2027, 1, 1),
    deadline=date(2027, 12, 31),
)


def on(today, *movements, terms=GUITAR, weeks=MONDAYS):
    return figures(terms, weeks, movements, today)


def test_the_example_of_the_flow():
    assert on(date(2027, 1, 3)).contribution == 200_000
    assert on(date(2027, 2, 1)).contribution == 219_000
    early = (date(2027, 1, 20), 500_000)
    assert on(date(2027, 2, 1), early).contribution == 173_000


def test_a_period_keeps_its_contribution_and_changes_the_next_one():
    now = on(date(2027, 1, 20), (date(2027, 1, 20), 500_000))
    assert (now.contribution, now.contributed, now.pending) == (200_000, 500_000, 0)
    assert now.next_contribution == 173_000
    assert (now.balance, now.state) == (300_000, "ahead")


def test_part_of_a_contribution_leaves_the_rest_pending():
    now = on(date(2027, 1, 20), (date(2027, 1, 16), 50_000))
    assert now.pending == 150_000
    assert now.state == "on_time"  # the month is not over


def test_a_withdrawal_does_not_undo_the_contribution_of_the_month():
    now = on(
        date(2027, 1, 20),
        (date(2027, 1, 16), 200_000),
        (date(2027, 1, 18), -80_000),
    )
    assert (now.saved, now.contributed, now.pending) == (120_000, 200_000, 0)


def test_behind_after_a_period_ends():
    now = on(date(2027, 2, 1))
    assert (now.balance, now.state) == (-200_000, "behind")


def test_following_an_amount_that_does_not_divide_is_on_time():
    terms = replace(GUITAR, total=2_000_000)
    asked = on(date(2027, 1, 3), terms=terms).contribution
    assert asked == 167_000
    assert on(date(2027, 2, 3), (date(2027, 1, 15), asked), terms=terms).balance == 0


def test_the_last_period_asks_for_what_is_missing():
    now = on(date(2027, 12, 2), (date(2027, 11, 2), 2_399_500))
    assert (now.contribution, now.periods_left, now.next_contribution) == (500, 1, 0)


def test_dollars_round_to_one():
    terms = replace(GUITAR, total=1_000_00, currency="usd")
    assert on(date(2027, 1, 3), terms=terms).contribution == 84_00


def test_complete_and_past_its_deadline():
    done = on(date(2027, 3, 3), (date(2027, 2, 2), GUITAR.total))
    assert (done.state, done.missing, done.pending, done.projected_on) == ("complete", 0, 0, None)
    terms = replace(GUITAR, deadline=date(2027, 3, 10))
    late = on(date(2027, 3, 11), (date(2027, 2, 2), 100_000), terms=terms)
    assert (late.state, late.periods_left, late.contribution) == ("overdue", 0, 0)
    assert late.due_on is None and late.balance == 100_000 - terms.total


def test_not_started_shows_its_first_period():
    now = on(date(2026, 12, 28))
    assert (now.state, now.contribution, now.periods_left) == ("not_started", 200_000, 12)
    assert now.due_on == date(2027, 1, 15)


@pytest.mark.parametrize(
    ("today", "due_on"),
    [
        (date(2027, 1, 20), date(2027, 1, 31)),
        (date(2027, 2, 3), date(2027, 2, 28)),
        (date(2027, 4, 3), date(2027, 4, 30)),
    ],
)
def test_a_month_without_the_day_uses_its_last_one(today, due_on):
    assert on(today, terms=replace(GUITAR, day=31)).due_on == due_on


def test_a_plan_that_starts_mid_period_asks_from_its_first_day():
    terms = replace(GUITAR, day=5, first_day=date(2027, 1, 20))
    assert on(date(2027, 1, 20), terms=terms).due_on == date(2027, 1, 20)
    assert on(date(2027, 1, 20), terms=terms).periods_left == 12


def test_the_day_never_passes_the_deadline():
    terms = replace(GUITAR, day=30, deadline=date(2027, 12, 15))
    assert on(date(2027, 12, 1), terms=terms).due_on == date(2027, 12, 15)


def test_weeks_follow_the_week_start_of_the_user():
    terms = replace(GUITAR, frequency="weekly", day=5, first_day=date(2027, 1, 4))
    first = planned_periods(terms, MONDAYS)[0]
    assert (first.start, first.end, first.due_on) == (
        date(2027, 1, 4),
        date(2027, 1, 10),
        date(2027, 1, 8),
    )
    sunday = planned_periods(terms, Weeks.fixed(6))[0]
    assert (sunday.start, sunday.end) == (date(2027, 1, 4), date(2027, 1, 9))


def test_every_two_weeks_from_the_first_week():
    terms = replace(GUITAR, frequency="biweekly", day=5, first_day=date(2027, 1, 6))
    found = [(p.end, p.due_on) for p in planned_periods(terms, MONDAYS)[:2]]
    assert found == [
        (date(2027, 1, 17), date(2027, 1, 8)),
        (date(2027, 1, 31), date(2027, 1, 22)),
    ]


class TestProjection:
    def test_waits_for_two_closed_periods(self):
        saved = (date(2027, 1, 16), 200_000)
        assert on(date(2027, 2, 2), saved).projected_on is None
        assert on(date(2027, 3, 2), saved).projected_on == date(2028, 12, 15)

    def test_none_without_savings(self):
        assert on(date(2027, 5, 2)).projected_on is None

    def test_none_when_it_is_too_far(self):
        assert on(date(2027, 5, 2), (date(2027, 1, 16), 1)).projected_on is None

    def test_a_contribution_of_the_month_counts_from_the_next(self):
        rows = [(date(2027, m, 16), 200_000) for m in (1, 2, 3)]
        assert on(date(2027, 3, 20), *rows).projected_on == date(2027, 12, 15)
        assert on(date(2027, 3, 2), *rows[:2]).projected_on == date(2027, 12, 15)


def test_what_it_would_have_on_a_day():
    today = date(2027, 1, 3)
    now = on(today)
    assert expected_on(GUITAR, MONDAYS, now, date(2027, 3, 31), today) == 600_000
    assert expected_on(GUITAR, MONDAYS, now, date(2027, 12, 31), today) == GUITAR.total


def test_round_up_is_exact():
    assert round_up(300, 3, 100) == 100
    assert round_up(301, 3, 100) == 200
    assert round_up(0, 3, 100) == 0
