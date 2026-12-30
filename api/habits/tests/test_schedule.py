from datetime import date

import pytest

from habits.schedule import (
    MONTH,
    QUARTER,
    WEEK,
    YEAR,
    Schedule,
    Slot,
    biweekly_start,
    ended,
    first_occurrence,
    horizon_bounds,
    matches,
    slot_on,
    slots,
)

# 2026-12-07 is a Monday.
MON = date(2026, 12, 7)


def days_of(schedule, through):
    return [slot.start for slot in slots(schedule, through)]


def test_daily_defaults_to_every_day_and_honors_weekdays():
    every = Schedule("daily", MON)
    assert len(days_of(every, date(2026, 12, 13))) == 7
    weekdays = Schedule("daily", MON, schedule_days=(1, 3, 5))
    assert days_of(weekdays, date(2026, 12, 13)) == [MON, date(2026, 12, 9), date(2026, 12, 11)]


def test_weekly_counts_times_and_shortens_the_first_week():
    schedule = Schedule("weekly", date(2026, 12, 10), schedule_days=(1, 3, 5), times_per_period=3)
    result = list(slots(schedule, date(2026, 12, 20)))
    # Thursday start: only Friday is left in the first week.
    assert result[0] == Slot(date(2026, 12, 10), date(2026, 12, 13), 1)
    assert result[1] == Slot(date(2026, 12, 14), date(2026, 12, 20), 3)


def test_weekly_prorates_a_first_week_shorter_than_seven_days():
    """Flow 06 revision, decision 2: ceil(times x days left / 7), at least 1."""
    every_day = (1, 2, 3, 4, 5, 6, 7)
    saturday = Schedule("weekly", date(2026, 12, 12), schedule_days=every_day, times_per_period=3)
    assert next(slots(saturday, date(2026, 12, 13))) == Slot(
        date(2026, 12, 12), date(2026, 12, 13), 1
    )
    wednesday = Schedule("weekly", date(2026, 12, 9), schedule_days=every_day, times_per_period=5)
    assert next(slots(wednesday, date(2026, 12, 13))).required == 4
    sunday = Schedule("weekly", date(2026, 12, 13), schedule_days=every_day, times_per_period=7)
    assert next(slots(sunday, date(2026, 12, 13))).required == 1


def test_weekly_follows_the_week_start_day():
    schedule = Schedule(
        "weekly", MON, week_start_day=6, schedule_days=ALL, times_per_period=2
    )  # weeks start on Sunday
    first = next(slots(schedule, MON))
    assert first == Slot(MON, date(2026, 12, 12), 2)


ALL = (1, 2, 3, 4, 5, 6, 7)


def test_biweekly_anchors_on_the_first_chosen_weekday():
    schedule = Schedule("biweekly", date(2026, 12, 9), schedule_days=(1, 5))  # Wednesday
    assert first_occurrence(schedule) == date(2026, 12, 11)
    assert days_of(schedule, date(2026, 12, 31)) == [
        date(2026, 12, 11),
        date(2026, 12, 21),
        date(2026, 12, 25),
    ]
    assert biweekly_start(schedule, date(2026, 12, 23)) == date(2026, 12, 21)


def test_monthly_weekdays_nth_weekday_and_last():
    every_monday = Schedule(
        "monthly", date(2027, 3, 1), monthly_mode="weekdays", schedule_days=(1,)
    )
    assert len(days_of(every_monday, date(2027, 3, 31))) == 5
    first_monday = Schedule(
        "monthly", date(2027, 1, 1), monthly_mode="nth_weekday", schedule_days=(1,), nth_week=1
    )
    assert days_of(first_monday, date(2027, 3, 31)) == [
        date(2027, 1, 4),
        date(2027, 2, 1),
        date(2027, 3, 1),
    ]
    last_friday = Schedule(
        "monthly", date(2027, 1, 1), monthly_mode="nth_weekday", schedule_days=(5,), nth_week=5
    )
    assert days_of(last_friday, date(2027, 2, 28)) == [date(2027, 1, 29), date(2027, 2, 26)]


def test_monthly_days_move_to_the_last_day_once():
    schedule = Schedule(
        "monthly", date(2027, 2, 1), monthly_mode="month_days", month_days=(15, 30, 31)
    )
    assert days_of(schedule, date(2027, 3, 31)) == [
        date(2027, 2, 15),
        date(2027, 2, 28),
        date(2027, 3, 15),
        date(2027, 3, 30),
        date(2027, 3, 31),
    ]


def test_quarterly_is_one_occurrence_per_calendar_quarter():
    schedule = Schedule("quarterly", date(2027, 2, 10))
    assert list(slots(schedule, date(2027, 7, 1))) == [
        Slot(date(2027, 2, 10), date(2027, 3, 31), 1),
        Slot(date(2027, 4, 1), date(2027, 6, 30), 1),
        Slot(date(2027, 7, 1), date(2027, 9, 30), 1),
    ]


def test_recurrence_ends_on_a_date():
    schedule = Schedule("daily", MON, recurrence_end="on_date", end_date=date(2026, 12, 9))
    assert days_of(schedule, date(2026, 12, 31)) == [MON, date(2026, 12, 8), date(2026, 12, 9)]
    weekly = Schedule(
        "weekly",
        MON,
        schedule_days=ALL,
        times_per_period=3,
        recurrence_end="on_date",
        end_date=date(2026, 12, 15),
    )
    assert list(slots(weekly, date(2026, 12, 31)))[-1] == Slot(
        date(2026, 12, 14), date(2026, 12, 15), 2
    )
    assert ended(schedule, date(2026, 12, 10)) and not ended(schedule, date(2026, 12, 9))


def test_recurrence_ends_after_a_count_or_once():
    schedule = Schedule("daily", MON, recurrence_end="after_count", end_count=3)
    assert len(days_of(schedule, date(2027, 1, 31))) == 3
    assert not ended(schedule, date(2026, 12, 9)) and ended(schedule, date(2026, 12, 10))
    weekly = Schedule(
        "weekly",
        MON,
        schedule_days=ALL,
        times_per_period=3,
        recurrence_end="after_count",
        end_count=4,
    )
    assert [s.required for s in slots(weekly, date(2027, 1, 31))] == [3, 1]
    once = Schedule("quarterly", MON, recurrence_end="once")
    assert len(list(slots(once, date(2028, 1, 1)))) == 1


def test_slot_on_and_matches():
    schedule = Schedule("weekly", MON, schedule_days=(1, 3), times_per_period=1)
    assert slot_on(schedule, date(2026, 12, 10)) == Slot(MON, date(2026, 12, 13), 1)
    assert matches(schedule, date(2026, 12, 9)) and not matches(schedule, date(2026, 12, 10))
    daily = Schedule("daily", MON, schedule_days=(1,))
    assert slot_on(daily, date(2026, 12, 8)) is None


@pytest.mark.parametrize(
    "horizon,expected",
    [
        (WEEK, (date(2026, 12, 7), date(2026, 12, 13))),
        (MONTH, (date(2026, 12, 1), date(2026, 12, 31))),
        (QUARTER, (date(2026, 10, 1), date(2026, 12, 31))),
        (YEAR, (date(2026, 1, 1), date(2026, 12, 31))),
    ],
)
def test_horizon_bounds(horizon, expected):
    assert horizon_bounds(horizon, date(2026, 12, 10), 0) == expected


class TestAnyDayOfTheMonth:
    """Flow 23: X times a month on any day."""

    def month(self, start, times, **over):
        return Schedule("monthly", start, monthly_mode="any_day", times_per_period=times, **over)

    def test_a_month_is_one_slot_that_asks_for_its_times(self):
        result = list(slots(self.month(date(2027, 2, 1), 28), date(2027, 3, 31)))
        assert result == [
            Slot(date(2027, 2, 1), date(2027, 2, 28), 28),
            Slot(date(2027, 3, 1), date(2027, 3, 31), 28),
        ]

    def test_the_first_month_is_prorated(self):
        # 4 x 15 / 30, decision 12.
        assert next(slots(self.month(date(2027, 6, 16), 4), date(2027, 6, 30))).required == 2
        assert next(slots(self.month(date(2027, 6, 30), 4), date(2027, 6, 30))).required == 1

    def test_an_end_on_a_date_never_asks_for_more_days_than_it_leaves(self):
        schedule = self.month(
            date(2027, 6, 1), 20, recurrence_end="on_date", end_date=date(2027, 7, 3)
        )
        result = list(slots(schedule, date(2027, 7, 31)))
        assert [(s.end, s.required) for s in result] == [
            (date(2027, 6, 30), 20),
            (date(2027, 7, 3), 3),
        ]

    def test_an_end_after_a_count_stops_at_it(self):
        schedule = self.month(date(2027, 6, 1), 4, recurrence_end="after_count", end_count=6)
        assert [s.required for s in slots(schedule, date(2027, 9, 30))] == [4, 2]
        assert ended(schedule, date(2027, 8, 1))
        assert not ended(schedule, date(2027, 7, 31))
