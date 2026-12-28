"""Period evaluation, streaks, horizons and milestones (flow 10, ADR 0019 sections 3 to 5)."""

from datetime import date, timedelta
from decimal import Decimal

import pytest

from core.periods import period_bounds, week_number
from habits.models import HabitArchivedRange, HabitConfigVersion, HabitHorizon, HabitStreak
from tracking.models import HabitLog, Milestone, PeriodResult
from tracking.selectors.views import day_status, load
from tracking.services.evaluation import evaluate_habit, evaluate_user, period_progress
from tracking.signals import milestone_achieved, period_evaluated
from tracking.tests.helpers import NOW, TODAY, days_before, log, make_habit

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _monday_weeks(user):
    user.timezone = "America/Bogota"
    user.week_start_day = 0
    user.save()


def results(habit, horizon="day"):
    return list(PeriodResult.objects.filter(habit=habit, horizon=horizon).order_by("period_start"))


def streak(habit, horizon="day"):
    return HabitStreak.objects.get(habit=habit, horizon=horizon)


class TestPeriods:
    @pytest.mark.parametrize(
        ("wsd", "expected"),
        [
            (0, (date(2026, 11, 9), date(2026, 11, 15))),
            (6, (date(2026, 11, 8), date(2026, 11, 14))),
        ],
    )
    def test_week_follows_the_week_start_day(self, wsd, expected):
        assert period_bounds("weekly", date(2026, 11, 11), wsd) == expected

    def test_month_is_the_calendar_month(self):
        assert period_bounds("monthly", date(2028, 2, 10), 0) == (
            date(2028, 2, 1),
            date(2028, 2, 29),
        )

    def test_week_number_uses_the_fourth_day(self):
        assert week_number(date(2026, 11, 9)) == 46
        assert week_number(date(2026, 11, 8)) == 46

    def test_daily_schedule_days_skip_days_that_are_not_due(self, user):
        habit = make_habit(user, days_before(7), schedule_days=[1, 3, 5])
        evaluate_habit(habit, NOW)
        assert [r.period_start.isoweekday() for r in results(habit)] == [1, 3, 5]


class TestDays:
    def test_each_day_gets_its_state(self, user):
        habit = make_habit(user, days_before(4), minimum=1500, target=2000)
        for n, value in ((1, 2000), (2, 1700), (3, 1500), (4, 500)):
            log(habit, days_before(n), value)
        evaluate_habit(habit, NOW)
        rows = results(habit)
        assert [r.state for r in rows] == ["failed", "minimum", "partial", "target"]
        assert [r.total_value for r in rows] == [500, 1500, 1700, 2000]
        assert [r.compliance_pct for r in rows] == [Decimal("0"), *[Decimal("100")] * 3]
        assert all(r.is_primary and r.due_occurrences == 1 for r in rows)
        assert [r.met_target for r in rows] == [False, False, False, True]

    def test_a_repeatable_habit_sums_its_logs(self, user):
        habit = make_habit(user, days_before(1), minimum=1500, target=2000, repeatable=True)
        for value in (500, 700, 400):
            log(habit, days_before(1), value)
        evaluate_habit(habit, NOW)
        (row,) = results(habit)
        assert (row.total_value, row.state) == (1600, "partial")

    def test_the_open_period_is_never_stored(self, user):
        habit = make_habit(user, TODAY, minimum=1500, target=2000)
        log(habit, TODAY, 2000)
        evaluate_habit(habit, NOW)
        assert not PeriodResult.objects.filter(habit=habit).exists()
        outcome = period_progress(habit, "day", TODAY)
        assert outcome.start == TODAY and outcome.met_target

    def test_soft_deleted_logs_do_not_count(self, user):
        habit = make_habit(user, days_before(1))
        entry = log(habit, days_before(1), 2000)
        HabitLog.objects.filter(id=entry.id).update(is_deleted=True)
        evaluate_habit(habit, NOW)
        assert not results(habit)[0].met_minimum

    def test_a_retroactive_edit_recomputes(self, user):
        habit = make_habit(user, days_before(2))
        entry = log(habit, days_before(2), 2000)
        evaluate_habit(habit, NOW)
        assert results(habit)[0].met_minimum
        HabitLog.objects.filter(id=entry.id).update(value=100)
        evaluate_habit(habit, NOW)
        assert not results(habit)[0].met_minimum

    def test_each_period_uses_its_version(self, user):
        habit = make_habit(user, days_before(4), minimum=1500)
        new = HabitConfigVersion.objects.get(habit=habit)
        new.pk = None
        new.effective_from, new.minimum, new.target = days_before(2), 2500, 2500
        new.save()
        for n in range(1, 5):
            log(habit, days_before(n), 2000)
        evaluate_habit(habit, NOW)
        rows = results(habit)
        assert [r.met_minimum for r in rows] == [True, True, False, False]
        assert rows[-1].config_version_id == new.id


class TestHorizonsAboveTheDay:
    def test_a_week_needs_every_due_day(self, user):
        habit = make_habit(user, date(2026, 11, 2), minimum=1500, target=2000)
        for day in (2, 3, 4, 6, 7, 8):
            log(habit, date(2026, 11, day), 1500)
        evaluate_habit(habit, NOW)
        (week,) = results(habit, "week")
        assert (week.period_start, week.period_end) == (date(2026, 11, 2), date(2026, 11, 8))
        assert (week.state, week.due_occurrences, week.met_occurrences) == ("failed", 7, 6)
        assert not week.is_primary
        log(habit, date(2026, 11, 5), 2000)
        evaluate_habit(habit, NOW)
        (week,) = results(habit, "week")
        assert week.state == "approved" and week.met_minimum

    @pytest.mark.parametrize(("logged", "state"), [(28, "approved"), (27, "failed")])
    def test_a_month_needs_ninety_percent(self, user, logged, state):
        habit = make_habit(user, date(2026, 10, 1), minimum=1500, target=2000)
        for day in range(1, logged + 1):
            log(habit, date(2026, 10, day), 1500)
        evaluate_habit(habit, NOW)
        october = next(r for r in results(habit, "month") if r.period_start == date(2026, 10, 1))
        assert (october.state, october.due_occurrences, october.met_occurrences) == (
            state,
            31,
            logged,
        )

    def test_monthly_times_on_any_day_need_every_time(self, user):
        """Flow 23, decision 11: 9 of 10 is not enough, and a day counts once."""
        habit = make_habit(
            user,
            date(2026, 10, 1),
            unit="minutes",
            minimum=20,
            target=30,
            frequency="monthly",
            monthly_mode="any_day",
            times_per_period=10,
        )
        for day in range(1, 10):
            log(habit, date(2026, 10, day), 30)
        log(habit, date(2026, 10, 9), 30)
        evaluate_habit(habit, NOW)
        (month,) = [r for r in results(habit, "month") if r.period_start == date(2026, 10, 1)]
        assert month.is_primary and (month.due_occurrences, month.met_occurrences) == (10, 9)
        assert not month.met_minimum
        log(habit, date(2026, 10, 31), 20)
        evaluate_habit(habit, NOW)
        (month,) = [r for r in results(habit, "month") if r.period_start == date(2026, 10, 1)]
        assert month.met_minimum and not month.met_target
        assert not results(habit)  # a counted form has no day rows

    def test_weekly_times_count_the_days_at_the_minimum(self, user):
        habit = make_habit(
            user,
            date(2026, 11, 2),
            unit="minutes",
            minimum=20,
            target=30,
            frequency="weekly",
            schedule_days=[1, 2, 3, 4, 5, 6, 7],
            times_per_period=3,
        )
        for day, value in ((2, 25), (3, 15), (5, 30), (7, 40)):
            log(habit, date(2026, 11, day), value)
        evaluate_habit(habit, NOW)
        (week,) = results(habit, "week")
        assert week.is_primary and week.total_value == 110
        assert (week.due_occurrences, week.met_occurrences, week.target_occurrences) == (3, 3, 2)
        assert week.met_minimum and not week.met_target
        assert not results(habit)  # a counted form has no day rows


class TestQuitHabits:
    def test_unlogged_days_are_at_the_target(self, user):
        habit = make_habit(user, days_before(3), kind="negative", unit="times", minimum=3)
        evaluate_habit(habit, NOW)
        assert [r.state for r in results(habit)] == ["target"] * 3
        habit.refresh_from_db()
        assert habit.current_streak == 3

    def test_going_over_the_limit_breaks_the_streak(self, user):
        habit = make_habit(user, days_before(3), kind="negative", unit="times", minimum=3, target=0)
        log(habit, days_before(3), 2)
        log(habit, days_before(2), 5)
        evaluate_habit(habit, NOW)
        assert [r.state for r in results(habit)] == ["partial", "failed", "target"]
        habit.refresh_from_db()
        assert (habit.current_streak, habit.best_streak) == (1, 1)


class TestStreaks:
    def test_the_open_period_adds_once_met(self, user):
        habit = make_habit(user, days_before(3), minimum=1500)
        for n in range(0, 4):
            log(habit, days_before(n), 1500)
        evaluate_habit(habit, NOW)
        habit.refresh_from_db()
        assert habit.current_streak == 4
        day = streak(habit)
        assert (day.current, day.best, day.started_on) == (4, 4, days_before(3))
        assert set(HabitStreak.objects.filter(habit=habit).values_list("horizon", flat=True)) == {
            "day",
            "week",
            "month",
            "quarter",
        }

    def test_a_missed_day_resets_and_a_freeze_protects(self, user):
        habit = make_habit(user, days_before(4), minimum=1500)
        for n in (1, 2, 4):
            log(habit, days_before(n), 1500)
        evaluate_habit(habit, NOW)
        habit.refresh_from_db()
        assert (habit.current_streak, habit.best_streak) == (2, 2)
        PeriodResult.objects.filter(habit=habit, horizon="day", period_start=days_before(3)).update(
            protected_by_freeze=True
        )
        evaluate_habit(habit, NOW)
        habit.refresh_from_db()
        # Flow 19: the frozen day neither adds to the streak nor breaks it.
        assert habit.current_streak == 3
        assert results(habit)[1].streak_after == 1

    def test_a_biweekly_period_counts_two_weeks(self, user):
        habit = make_habit(
            user, date(2026, 10, 12), frequency="biweekly", schedule_days=[1], minimum=1500
        )
        for day in (date(2026, 10, 12), date(2026, 10, 26)):
            log(habit, day, 1500)
        evaluate_habit(habit, NOW)
        windows = results(habit, "biweekly")
        assert [(r.period_start, r.period_end) for r in windows] == [
            (date(2026, 10, 12), date(2026, 10, 25)),
            (date(2026, 10, 26), date(2026, 11, 8)),
        ]
        assert all(r.is_primary and r.met_minimum for r in windows)
        habit.refresh_from_db()
        assert habit.current_streak == 4 and streak(habit, "week").current == 4


class TestHabitHorizons:
    def test_a_met_horizon_is_approved_and_offers_the_archive(self, user):
        start = days_before(40)
        habit = make_habit(user, start, minimum=1500)
        for n in range(30):
            log(habit, start + timedelta(days=n), 1500)
        evaluate_habit(habit, NOW)
        first, second = HabitHorizon.objects.filter(habit=habit).order_by("start_date")
        assert (first.result, first.compliance_pct) == ("approved", Decimal("100.00"))
        assert first.closed_at and first.archive_offered_at
        assert (second.start_date, second.closed_at) == (start + timedelta(days=30), None)

    def test_a_missed_horizon_fails_without_an_offer(self, user):
        habit = make_habit(user, days_before(40), minimum=1500)
        evaluate_habit(habit, NOW)
        first = HabitHorizon.objects.filter(habit=habit).order_by("start_date").first()
        assert first.result == "failed" and first.archive_offered_at is None

    def test_an_archived_habit_opens_no_new_horizon(self, user):
        habit = make_habit(user, days_before(40), minimum=1500)
        type(habit).objects.filter(id=habit.id).update(status="archived")
        evaluate_habit(habit, NOW)
        assert HabitHorizon.objects.filter(habit=habit).count() == 1


class TestArchivedDays:
    """ADR 0019 section 5: archived days are frozen, streaks resume where they stopped."""

    @pytest.fixture
    def habit(self, user):
        habit = make_habit(user, days_before(10))
        for n in (10, 9, 8, 3, 2, 1):
            log(habit, days_before(n), 1500)
        HabitArchivedRange.objects.create(
            user=user, habit=habit, starts_on=days_before(7), ends_on=days_before(3)
        )
        return habit

    def test_archived_days_have_no_result_and_keep_the_streak(self, habit):
        evaluate_habit(habit, NOW)
        assert [r.period_start for r in results(habit)] == [
            days_before(n) for n in (10, 9, 8, 3, 2, 1)
        ]
        assert streak(habit).current == 6

    def test_archived_days_do_not_count_toward_milestones(self, habit):
        evaluate_habit(habit, NOW)
        assert not Milestone.objects.filter(habit=habit).exists()

    def test_a_week_touching_an_archived_day_is_not_evaluated(self, user):
        habit = make_habit(user, days_before(21), frequency="weekly", times_per_period=1)
        HabitArchivedRange.objects.create(
            user=user, habit=habit, starts_on=days_before(10), ends_on=days_before(9)
        )
        evaluate_habit(habit, NOW)
        assert [r.period_start for r in results(habit, "week")] == [
            days_before(21),
            days_before(7),
        ]

    def test_the_views_show_archived_days_as_not_due(self, habit):
        data = load([habit], days_before(10), TODAY)[habit.id]
        assert [day_status(data, days_before(n), TODAY) for n in (8, 7, 4, 3)] == [
            "target",
            "not_due",
            "not_due",
            "target",
        ]


class TestMilestones:
    def test_seven_days_create_one_milestone(self, user):
        habit = make_habit(user, days_before(7))
        for n in range(1, 8):
            log(habit, days_before(n), 1500)
        evaluate_habit(habit, NOW)
        evaluate_habit(habit, NOW)  # idempotent
        assert list(Milestone.objects.values_list("threshold", "streak_started_on")) == [
            (7, days_before(7))
        ]

    def test_a_retroactive_slip_revokes_and_a_new_streak_earns_again(self, user):
        habit = make_habit(user, days_before(16), kind="negative", unit="times")
        evaluate_habit(habit, NOW)
        assert Milestone.objects.filter(revoked_at__isnull=True).count() == 2
        log(habit, days_before(10), 1)
        evaluate_habit(habit, NOW)
        live = Milestone.objects.filter(revoked_at__isnull=True)
        assert list(live.values_list("threshold", "streak_started_on")) == [(7, days_before(9))]
        assert Milestone.objects.filter(revoked_at__isnull=False).count() == 2

    def test_achievement_signal(self, user):
        habit = make_habit(user, days_before(7), kind="negative", unit="times")
        seen = []

        def handler(sender, milestone, **kw):
            seen.append((milestone.threshold, milestone.threshold_unit))

        milestone_achieved.connect(handler)
        try:
            with pytest.MonkeyPatch.context() as mp:
                mp.setattr("django.db.transaction.on_commit", lambda func, **kw: func())
                evaluate_habit(habit, NOW)
        finally:
            milestone_achieved.disconnect(handler)
        assert seen == [(7, "days")]


class TestMilestoneUnits:
    """Flow 18 decision 1: the unit follows the frequency."""

    def units(self, habit):
        return sorted(
            Milestone.objects.filter(habit=habit, revoked_at__isnull=True).values_list(
                "threshold_unit", "threshold"
            )
        )

    def test_a_weekly_habit_counts_weeks(self, user):
        habit = make_habit(
            user,
            date(2026, 10, 12),
            kind="negative",
            unit="times",
            frequency="weekly",
            schedule_days=[1, 2, 3, 4, 5, 6, 7],
            times_per_period=1,
        )
        evaluate_habit(habit, NOW)
        assert self.units(habit) == [("weeks", 4)]

    def test_a_biweekly_period_counts_two_weeks(self, user):
        habit = make_habit(
            user,
            date(2026, 10, 12),
            kind="negative",
            unit="times",
            frequency="biweekly",
            schedule_days=[1],
        )
        evaluate_habit(habit, NOW)
        assert len(results(habit, "biweekly")) == 2
        assert self.units(habit) == [("weeks", 4)]

    def test_a_quarter_counts_three_months(self, user):
        habit = make_habit(
            user, date(2026, 7, 1), kind="negative", unit="times", frequency="quarterly"
        )
        evaluate_habit(habit, NOW)
        assert self.units(habit) == [("months", 3)]

    def test_a_frequency_change_keeps_the_earlier_unit(self, user):
        habit = make_habit(user, date(2026, 10, 12), kind="negative", unit="times")
        evaluate_habit(habit, NOW)
        assert self.units(habit) == [("days", 7), ("days", 14)]
        weekly = {
            "frequency": "weekly",
            "schedule_days": [1, 2, 3, 4, 5, 6, 7],
            "times_per_period": 1,
        }
        version = HabitConfigVersion.objects.get(habit=habit)
        version.pk = None
        version.effective_from = date(2026, 10, 26)
        for key, value in weekly.items():
            setattr(version, key, value)
            setattr(habit, key, value)
        version.save()
        habit.save()
        evaluate_habit(habit, NOW)
        # The daily run (12-10 to 25-10) keeps its milestones; two weeks earn none yet.
        assert self.units(habit) == [("days", 7), ("days", 14)]


def test_period_evaluated_reports_primary_rows_and_the_previous_state(user):
    habit = make_habit(user, days_before(1))
    events = []

    def handler(sender, result, previous, **kw):
        events.append((result.horizon, result.met_minimum, previous))

    period_evaluated.connect(handler)
    try:
        evaluate_habit(habit, NOW)
        log(habit, days_before(1), 2000)
        evaluate_habit(habit, NOW)
        evaluate_habit(habit, NOW)
    finally:
        period_evaluated.disconnect(handler)
    assert events == [
        ("day", False, None),
        ("day", True, {"met_minimum": False, "met_target": False, "protected_by_freeze": False}),
    ]


def test_today_follows_the_user_timezone(user):
    # 03:00 UTC on 10 November is still 9 November in Bogota.
    late = NOW.replace(day=10, hour=3)
    habit = make_habit(user, days_before(1))
    evaluate_habit(habit, late)
    assert [r.period_start for r in results(habit)] == [days_before(1)]
    user.timezone = "Asia/Tokyo"  # already 10 November there
    user.save()
    habit.refresh_from_db()
    evaluate_habit(habit, late)
    assert [r.period_start for r in results(habit)] == [days_before(1), TODAY]


def test_evaluate_user_applies_due_versions_first(user):
    habit = make_habit(user, days_before(3), minimum=1500)
    version = HabitConfigVersion.objects.get(habit=habit)
    version.pk = None
    version.effective_from, version.minimum, version.target = TODAY, 1800, 1800
    version.save()
    assert evaluate_user(user, NOW) == 1
    habit.refresh_from_db()
    assert (habit.minimum, habit.config_effective_from) == (1800, TODAY)
    user.refresh_from_db()
    assert user.last_period_evaluation_at == NOW
