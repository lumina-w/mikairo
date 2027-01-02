"""The due days of a calendar habit follow the events of its series (R14)."""

from datetime import UTC, date, datetime, time, timedelta

import pytest
from django.utils import timezone

from core.time import local_midnight, local_today
from focus.models import FocusSession
from gamification.models import CoinTransaction
from habits.models import (
    Habit,
    HabitCalendarDay,
    HabitConfigVersion,
    HabitLostBlock,
    HabitStreak,
)
from habits.selectors.calendar_days import due_days
from habits.services.calendar_days import events_change, purge_lost_blocks
from habits.services.export import export_calendar_days, export_lost_blocks
from integrations.models import (
    CalendarConnection,
    CalendarEventInstance,
    CalendarEventSeries,
    CalendarSource,
)
from integrations.services.links import break_links, restore_links
from tracking.models import PeriodResult
from tracking.services.evaluation import evaluate_habit, evaluate_user
from tracking.tests.helpers import NOW, TODAY, days_before, make_habit

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _bogota(user):
    user.timezone = "America/Bogota"
    user.week_start_day = 0
    user.save()


def make_series(owner, external_id="s1") -> CalendarEventSeries:
    connection, _ = CalendarConnection.objects.get_or_create(
        user=owner, defaults={"access_token": "x"}
    )
    source, _ = CalendarSource.objects.get_or_create(
        user=owner, connection=connection, external_id="c", defaults={"name": "Work"}
    )
    CalendarSource.objects.filter(id=source.id).update(included=True)
    return CalendarEventSeries.objects.create(
        user=owner, source=source, external_id=external_id, title="Focus"
    )


@pytest.fixture
def series(user):
    return make_series(user)


def block(series, day: date, hour=14, **extra) -> CalendarEventInstance:
    """A one-hour event: 14:00 UTC is 09:00 in Bogota."""
    start = datetime.combine(day, time(hour), tzinfo=UTC)
    return CalendarEventInstance.objects.create(
        user=series.user,
        series=series,
        external_id=f"{series.external_id}-{start.isoformat()}",
        start_at=start,
        end_at=start + timedelta(hours=1),
        **extra,
    )


def follower(user, series, start: date, **extra) -> Habit:
    config = {"unit": "minutes", "minimum": 30, "follows_calendar": True, **extra}
    return make_habit(user, start, link_type="calendar", calendar_series_id=series.id, **config)


def focus(habit, day: date, minutes=40) -> FocusSession:
    start = datetime.combine(day, time(14), tzinfo=UTC)
    return FocusSession.objects.create(
        user=habit.user,
        habit=habit,
        config={},
        started_at=start,
        ended_at=start + timedelta(minutes=minutes),
        focused_seconds=minutes * 60,
        status="completed",
        source="timer",
        updated_at=start,
    )


def move(event: CalendarEventInstance, days=1) -> None:
    event.start_at += timedelta(days=days)
    event.end_at += timedelta(days=days)
    event.save()


def remove(series, learned: datetime = NOW) -> None:
    """A sync that learns at `learned` that the events of the series are gone."""
    with events_change(series.user, [series.id], learned):
        CalendarEventInstance.objects.filter(series=series).delete()


def correct(session: FocusSession, minutes: int) -> None:
    session.focused_seconds = minutes * 60
    session.save()


def paid_periods(habit) -> list[date]:
    """The start of each period a result of the habit paid, one per transaction."""
    return sorted(
        CoinTransaction.objects.filter(
            habit=habit, reason__in=("habit_minimum", "habit_partial", "habit_target")
        ).values_list("period_start", flat=True)
    )


def day_results(habit) -> dict[date, bool]:
    rows = PeriodResult.objects.filter(habit=habit, horizon="day")
    return {row.period_start: row.met_minimum for row in rows}


def stored(habit) -> dict[date, bool]:
    return dict(HabitCalendarDay.objects.filter(habit=habit).values_list("date", "due"))


class TestDueDays:
    def test_only_the_days_with_a_timed_event_are_due(self, user, series):
        habit = follower(user, series, days_before(5))
        block(series, days_before(5))
        block(series, days_before(5), hour=18)  # two events make one day
        block(series, days_before(4), status="cancelled")
        block(series, days_before(3), is_all_day=True)
        block(series, days_before(1))
        assert due_days(habit, days_before(5), TODAY) == {days_before(5), days_before(1)}

    def test_an_event_belongs_to_the_local_day_it_starts(self, user, series):
        habit = follower(user, series, days_before(3))
        block(series, days_before(1), hour=3)  # 22:00 of the day before in Bogota
        assert due_days(habit, days_before(3), TODAY) == {days_before(2)}

    def test_a_day_without_an_event_keeps_the_streak(self, user, series):
        habit = follower(user, series, days_before(4))
        for n in (4, 2, 1):
            block(series, days_before(n))
            focus(habit, days_before(n))
        evaluate_habit(habit, NOW)
        assert day_results(habit) == {days_before(n): True for n in (4, 2, 1)}
        assert HabitStreak.objects.get(habit=habit, horizon="day").current == 3

    def test_a_missed_event_fails(self, user, series):
        habit = follower(user, series, days_before(2))
        block(series, days_before(1))
        evaluate_habit(habit, NOW)
        assert day_results(habit) == {days_before(1): False}

    def test_an_event_moved_today_stops_making_today_due(self, user, series):
        habit = follower(user, series, days_before(1))
        event = block(series, TODAY, hour=20)
        evaluate_habit(habit, NOW)
        assert due_days(habit, TODAY, TODAY) == {TODAY}
        move(event)
        tomorrow = TODAY + timedelta(days=1)
        assert due_days(habit, TODAY, tomorrow) == {tomorrow}

    def test_a_broken_link_has_no_due_days_until_it_is_back(self, user, series):
        habit = follower(user, series, days_before(1))
        block(series, TODAY + timedelta(days=1))
        break_links(user, [series.id])
        habit.refresh_from_db()
        assert due_days(habit, TODAY, TODAY + timedelta(days=2)) == frozenset()

    def test_what_was_over_before_linking_does_not_count(self, user, series):
        habit = follower(user, series, TODAY)
        block(series, TODAY, hour=12)
        block(series, TODAY + timedelta(days=1))
        habit.calendar_linked_at = NOW
        assert due_days(habit, TODAY, TODAY + timedelta(days=1)) == {TODAY + timedelta(days=1)}

    def test_the_events_of_another_user_never_count(self, user, other_user):
        theirs = make_series(other_user, "theirs")
        block(theirs, TODAY)
        habit = follower(user, theirs, TODAY)
        assert due_days(habit, TODAY, TODAY) == frozenset()


class TestClosedDays:
    def test_deleting_the_event_later_changes_nothing(self, user, series):
        habit = follower(user, series, days_before(3))
        for n in (3, 2, 1):
            block(series, days_before(n))
        focus(habit, days_before(3))
        evaluate_habit(habit, NOW)
        before = list(
            PeriodResult.objects.filter(habit=habit).order_by("id").values_list("id", "coins")
        )
        CalendarEventInstance.objects.all().delete()
        evaluate_habit(habit, NOW + timedelta(hours=1))
        assert before == list(
            PeriodResult.objects.filter(habit=habit).order_by("id").values_list("id", "coins")
        )
        assert day_results(habit) == {
            days_before(3): True,
            days_before(2): False,
            days_before(1): False,
        }

    def test_an_event_added_later_to_a_closed_day_changes_nothing(self, user, series):
        habit = follower(user, series, days_before(2))
        evaluate_habit(habit, NOW)
        block(series, days_before(1))
        evaluate_habit(habit, NOW + timedelta(hours=1))
        assert day_results(habit) == {}
        assert stored(habit) == {days_before(2): False, days_before(1): False}

    def test_days_close_before_their_events_change(self, user, series):
        habit = follower(user, series, days_before(1))
        block(series, days_before(1))
        remove(series)
        evaluate_habit(habit, NOW)
        assert day_results(habit) == {days_before(1): False}

    def test_closing_is_scoped_to_the_user(self, user, other_user, series):
        habit = follower(user, series, days_before(1))
        block(series, TODAY)
        with events_change(other_user, [series.id], NOW):
            CalendarEventInstance.objects.all().delete()
        assert stored(habit) == {}
        assert not HabitLostBlock.objects.exists()

    def test_a_broken_link_closes_its_days_as_not_due(self, user, series):
        habit = follower(user, series, days_before(2))
        block(series, days_before(1))
        break_links(user, [series.id])
        evaluate_habit(habit, NOW)
        restore_links(user, [series.id])
        evaluate_habit(habit, NOW + timedelta(hours=1))
        assert day_results(habit) == {}

    def test_the_export_has_the_closed_days_of_the_user(self, user, other_user, series):
        habit = follower(user, series, days_before(1))
        block(series, days_before(1))
        evaluate_habit(habit, NOW)
        assert export_calendar_days(user) == [
            {"habit": str(habit.id), "date": days_before(1), "due": True}
        ]
        assert export_calendar_days(other_user) == []


class TestHeldDay:
    """A day that already pays keeps its result when its event moves or goes."""

    @pytest.mark.parametrize("target", [60, 40], ids=["minimum", "target"])
    @pytest.mark.parametrize("deleted", [True, False], ids=["deleted", "moved"])
    def test_it_keeps_its_result_and_its_coins(self, user, series, target, deleted):
        habit = follower(user, series, TODAY, target=target)
        event = block(series, TODAY)
        focus(habit, TODAY)
        evaluate_habit(habit, NOW)
        if deleted:
            event.delete()
        else:
            move(event)
        evaluate_habit(habit, NOW + timedelta(hours=1))
        assert due_days(habit, TODAY, TODAY) == {TODAY}
        for hours in (24, 25):
            evaluate_habit(habit, NOW + timedelta(hours=hours))
        result = PeriodResult.objects.get(habit=habit, horizon="day", period_start=TODAY)
        assert (result.met_minimum, result.met_target) == (True, target == 40)
        assert result.coins > 0
        assert paid_periods(habit) == [TODAY]
        assert stored(habit) == {TODAY: True}

    def test_an_unmet_day_does_not_apply_any_more(self, user, series):
        habit = follower(user, series, TODAY)
        event = block(series, TODAY)
        focus(habit, TODAY, minutes=10)
        evaluate_habit(habit, NOW)
        event.delete()
        evaluate_habit(habit, NOW + timedelta(days=1))
        assert day_results(habit) == {}
        assert stored(habit) == {TODAY: False}

    def test_moved_to_tomorrow_and_met_again_pays_each_day_once(self, user, series):
        tomorrow = TODAY + timedelta(days=1)
        habit = follower(user, series, TODAY)
        event = block(series, TODAY)
        focus(habit, TODAY)
        evaluate_habit(habit, NOW)
        move(event)
        focus(habit, tomorrow)
        evaluate_habit(habit, NOW + timedelta(days=1))
        for hours in (48, 49):
            evaluate_habit(habit, NOW + timedelta(hours=hours))
        assert day_results(habit) == {TODAY: True, tomorrow: True}
        assert paid_periods(habit) == [TODAY, tomorrow]

    def test_a_correction_that_still_pays_keeps_it(self, user, series):
        habit = follower(user, series, TODAY)
        event = block(series, TODAY)
        session = focus(habit, TODAY)
        evaluate_habit(habit, NOW)
        event.delete()
        correct(session, 30)
        evaluate_habit(habit, NOW + timedelta(hours=1))
        assert due_days(habit, TODAY, TODAY) == {TODAY}

    def test_a_correction_below_the_minimum_lets_it_go_until_it_pays_again(self, user, series):
        habit = follower(user, series, TODAY)
        block(series, TODAY)
        session = focus(habit, TODAY)
        evaluate_habit(habit, NOW)
        remove(series)
        correct(session, 10)
        evaluate_habit(habit, NOW + timedelta(hours=1))
        assert due_days(habit, TODAY, TODAY) == frozenset()
        correct(session, 35)
        evaluate_habit(habit, NOW + timedelta(hours=2))
        evaluate_habit(habit, NOW + timedelta(days=1))
        assert day_results(habit) == {TODAY: True}

    def test_a_correction_with_the_event_in_place_is_an_ordinary_day(self, user, series):
        habit = follower(user, series, TODAY)
        block(series, TODAY)
        session = focus(habit, TODAY)
        evaluate_habit(habit, NOW)
        correct(session, 10)
        evaluate_habit(habit, NOW + timedelta(days=1))
        assert day_results(habit) == {TODAY: False}

    def test_a_correction_after_it_closed_is_judged_as_any_closed_day(self, user, series):
        habit = follower(user, series, TODAY)
        event = block(series, TODAY)
        session = focus(habit, TODAY)
        evaluate_habit(habit, NOW)
        event.delete()
        evaluate_habit(habit, NOW + timedelta(days=1))
        correct(session, 10)
        evaluate_habit(habit, NOW + timedelta(days=1, hours=1))
        assert day_results(habit) == {TODAY: False}

    def test_a_sync_holds_it_before_the_events_change(self, user, series):
        habit = follower(user, series, TODAY)
        block(series, TODAY)
        focus(habit, TODAY)
        remove(series)
        break_links(user, [series.id])
        habit.refresh_from_db()
        assert due_days(habit, TODAY, TODAY) == {TODAY}

    def test_the_export_waits_for_it_to_close(self, user, series):
        habit = follower(user, series, TODAY)
        block(series, TODAY)
        focus(habit, TODAY)
        evaluate_habit(habit, NOW)
        assert stored(habit) == {TODAY: True}
        assert export_calendar_days(user) == []


class TestLateSession:
    """A session done on a block (14:00 to 14:40 UTC) that ends or arrives after its event went."""

    def test_the_same_day_it_holds_the_day(self, user, series):
        habit = follower(user, series, TODAY)
        block(series, TODAY)
        remove(series)
        evaluate_habit(habit, NOW)
        assert due_days(habit, TODAY, TODAY) == frozenset()
        focus(habit, TODAY)
        evaluate_habit(habit, NOW + timedelta(hours=1))
        assert due_days(habit, TODAY, TODAY) == {TODAY}
        evaluate_habit(habit, NOW + timedelta(days=1))
        assert day_results(habit) == {TODAY: True}
        assert paid_periods(habit) == [TODAY]

    @pytest.mark.parametrize("target", [60, 40], ids=["minimum", "target"])
    def test_after_midnight_it_opens_the_closed_day_and_pays_once(self, user, series, target):
        habit = follower(user, series, TODAY, target=target)
        block(series, TODAY)
        remove(series)
        evaluate_habit(habit, NOW + timedelta(days=1))
        assert (stored(habit), day_results(habit)) == ({TODAY: False}, {})
        focus(habit, TODAY)
        for hours in (25, 26):
            evaluate_habit(habit, NOW + timedelta(hours=hours))
        assert stored(habit) == {TODAY: True}
        result = PeriodResult.objects.get(habit=habit, horizon="day")
        assert (result.met_minimum, result.met_target) == (True, target == 40)
        assert paid_periods(habit) == [TODAY]
        assert HabitStreak.objects.get(habit=habit, horizon="day").current == 1

    def test_before_the_day_closes_late_it_counts_too(self, user, series):
        """The evaluation after midnight has not run when the session arrives."""
        habit = follower(user, series, TODAY)
        block(series, TODAY)
        remove(series)
        focus(habit, TODAY)
        evaluate_habit(habit, NOW + timedelta(days=1))
        assert day_results(habit) == {TODAY: True}

    def test_running_when_the_removal_was_known_it_holds_the_day(self, user, series):
        habit = follower(user, series, TODAY)
        block(series, TODAY)
        remove(series, NOW - timedelta(minutes=30))  # 14:30, before the session ended
        focus(habit, TODAY)
        evaluate_habit(habit, NOW)
        assert due_days(habit, TODAY, TODAY) == {TODAY}
        for hours in (24, 25):
            evaluate_habit(habit, NOW + timedelta(hours=hours))
        assert day_results(habit) == {TODAY: True}
        assert paid_periods(habit) == [TODAY]

    def test_past_midnight_the_day_is_the_one_its_block_started(self, user, series):
        habit = follower(user, series, TODAY)
        start = datetime(2026, 11, 10, 4, tzinfo=UTC)  # 23:00 of TODAY in Bogota
        event = block(series, TODAY)
        event.start_at, event.end_at = start, start + timedelta(hours=2)
        event.save()
        remove(series, start + timedelta(minutes=10))
        evaluate_habit(habit, start + timedelta(minutes=70))
        assert stored(habit) == {TODAY: False}
        session = focus(habit, TODAY)
        session.started_at, session.ended_at = start, start + timedelta(minutes=90)
        session.focused_seconds = 90 * 60
        session.save()
        for minutes in (91, 95):
            evaluate_habit(habit, start + timedelta(minutes=minutes))
        assert day_results(habit) == {TODAY: True}
        assert paid_periods(habit) == [TODAY]
        assert due_days(habit, TODAY + timedelta(days=1), TODAY + timedelta(days=1)) == frozenset()

    @pytest.mark.parametrize("minutes", [0, 2])
    def test_started_after_the_removal_was_known_it_holds_nothing(self, user, series, minutes):
        habit = follower(user, series, TODAY)
        block(series, TODAY)
        remove(series, NOW - timedelta(minutes=60 + minutes))  # 14:00 or 13:58
        focus(habit, TODAY)
        evaluate_habit(habit, NOW)
        assert due_days(habit, TODAY, TODAY) == frozenset()
        evaluate_habit(habit, NOW + timedelta(days=1))
        assert (stored(habit), day_results(habit)) == ({TODAY: False}, {})

    def test_an_unmet_day_still_does_not_apply(self, user, series):
        habit = follower(user, series, TODAY)
        block(series, TODAY)
        remove(series)
        evaluate_habit(habit, NOW + timedelta(days=1))
        focus(habit, TODAY, minutes=10)
        evaluate_habit(habit, NOW + timedelta(days=1, hours=1))
        assert (stored(habit), day_results(habit)) == ({TODAY: False}, {})

    def test_a_day_that_never_had_an_event_stays_closed(self, user, series):
        habit = follower(user, series, TODAY)
        evaluate_habit(habit, NOW + timedelta(days=1))
        focus(habit, TODAY)
        evaluate_habit(habit, NOW + timedelta(days=1, hours=1))
        assert stored(habit) == {TODAY: False}

    def test_moved_to_tomorrow_both_days_pay_once(self, user, series):
        tomorrow = TODAY + timedelta(days=1)
        habit = follower(user, series, TODAY)
        event = block(series, TODAY)
        with events_change(user, [series.id], NOW):
            move(event)
        evaluate_habit(habit, NOW + timedelta(days=1))
        focus(habit, tomorrow)
        focus(habit, TODAY)
        for hours in (48, 49):
            evaluate_habit(habit, NOW + timedelta(hours=hours))
        assert day_results(habit) == {TODAY: True, tomorrow: True}
        assert paid_periods(habit) == [TODAY, tomorrow]

    def test_only_started_blocks_that_go_are_kept(self, user, series):
        habit = follower(user, series, TODAY)
        block(series, TODAY)
        later = block(series, TODAY, hour=20)
        with events_change(user, [series.id], NOW):
            pass
        assert not habit.lost_blocks.exists()
        with events_change(user, [series.id], NOW):
            later.delete()
        assert not habit.lost_blocks.exists()
        remove(series)
        remove(series)
        assert habit.lost_blocks.get().lost_at == NOW

    def test_each_user_keeps_their_own(self, user, other_user, series):
        habit = follower(user, series, TODAY)
        others = make_series(other_user, "theirs")
        theirs = follower(other_user, others, TODAY)
        block(series, TODAY)
        block(others, TODAY)
        remove(series)
        assert habit.lost_blocks.count() == 1
        assert not theirs.lost_blocks.exists()
        assert len(export_lost_blocks(user)) == 1
        assert export_lost_blocks(other_user) == []

    def test_they_go_with_the_window_of_the_calendar(self, user, series):
        habit = follower(user, series, TODAY)
        for days in (29, 31):
            at = timezone.now() - timedelta(days=days)
            HabitLostBlock.objects.create(
                user=user, habit=habit, start_at=at, end_at=at, lost_at=at
            )
        assert purge_lost_blocks() == 1
        assert habit.lost_blocks.count() == 1


class TestAdoption:
    """Habits made before this rule take it from their next period."""

    def test_a_daily_habit_follows_its_events_from_tomorrow(self, user, series):
        habit = follower(user, series, days_before(3), follows_calendar=False)
        evaluate_user(user, NOW)
        past = day_results(habit)
        assert past == {days_before(n): False for n in (3, 2, 1)}
        latest = HabitConfigVersion.objects.filter(habit=habit).last()
        assert latest.follows_calendar
        assert latest.effective_from == TODAY + timedelta(days=1)
        habit.refresh_from_db()
        assert not habit.follows_calendar

        later = NOW + timedelta(days=3)
        block(series, TODAY + timedelta(days=2))
        evaluate_user(user, later)
        habit.refresh_from_db()
        assert habit.follows_calendar and habit.frequency == "daily"
        assert day_results(habit) == {
            **past,
            TODAY: False,
            TODAY + timedelta(days=2): False,
        }

    def test_a_weekly_habit_ends_its_week_first(self, user, series):
        habit = follower(
            user,
            series,
            days_before(7),
            follows_calendar=False,
            frequency="weekly",
            schedule_days=[1, 3, 5],
            times_per_period=3,
        )
        evaluate_user(user, NOW)
        latest = HabitConfigVersion.objects.filter(habit=habit).last()
        assert (latest.effective_from, latest.frequency) == (date(2026, 11, 16), "daily")
        assert (latest.schedule_days, latest.times_per_period) == (None, None)

    def test_it_runs_once(self, user, series):
        habit = follower(user, series, days_before(3), follows_calendar=False)
        evaluate_user(user, NOW)
        evaluate_user(user, NOW + timedelta(hours=1))
        assert HabitConfigVersion.objects.filter(habit=habit).count() == 2

    def test_a_waiting_change_takes_the_rule(self, user, series):
        habit = follower(user, series, days_before(3), follows_calendar=False)
        waiting = HabitConfigVersion.objects.create(
            user=user,
            habit=habit,
            effective_from=TODAY + timedelta(days=5),
            minimum=60,
            target=60,
            frequency="daily",
            schedule_days=[1],
        )
        evaluate_user(user, NOW)
        waiting.refresh_from_db()
        assert waiting.follows_calendar and waiting.schedule_days is None
        assert waiting.minimum == 60
        assert HabitConfigVersion.objects.filter(habit=habit).count() == 2

    def test_a_habit_created_today_takes_it_at_once(self, user, series):
        habit = follower(user, series, TODAY, follows_calendar=False, schedule_days=[2])
        evaluate_user(user, NOW)
        habit.refresh_from_db()
        assert habit.follows_calendar and habit.schedule_days is None
        assert HabitConfigVersion.objects.get(habit=habit).follows_calendar

    def test_free_habits_and_other_users_keep_theirs(self, user, other_user, series):
        free = make_habit(user, days_before(3))
        theirs = follower(other_user, series, days_before(3), follows_calendar=False)
        evaluate_user(user, NOW)
        for habit in (free, theirs):
            assert not HabitConfigVersion.objects.filter(
                habit=habit, follows_calendar=True
            ).exists()


class TestApi:
    def test_an_edit_ignores_the_frequency(self, auth_client, user, series):
        habit = follower(user, series, local_today(user) - timedelta(days=3))
        response = auth_client.patch(
            f"/api/v1/habits/{habit.id}",
            {"frequency": "weekly", "schedule_days": [1], "times_per_period": 1},
            format="json",
        )
        assert response.status_code == 200
        data = response.json()
        assert data["follows_calendar"] is True and data["frequency"] == "daily"
        assert data["scheduled_config"] is None

    def test_raising_the_minimum_keeps_following(self, auth_client, user, series):
        habit = follower(user, series, local_today(user) - timedelta(days=3))
        data = auth_client.patch(
            f"/api/v1/habits/{habit.id}", {"minimum": 45, "target": 45}, format="json"
        ).json()
        assert data["scheduled_config"]["minimum"] == 45
        assert data["scheduled_config"]["follows_calendar"] is True

    def test_a_new_series_keeps_the_days_of_the_old_one(self, auth_client, user, series):
        today = local_today(user)
        yesterday = today - timedelta(days=1)
        habit = follower(user, series, yesterday)
        block(series, yesterday)
        other = make_series(user, "s2")
        response = auth_client.patch(
            f"/api/v1/habits/{habit.id}", {"calendar_series": str(other.id)}, format="json"
        )
        assert response.status_code == 200, response.json()
        assert stored(habit) == {yesterday: True}
        habit.refresh_from_db()
        assert habit.calendar_linked_at is not None

    def test_today_says_whether_the_habit_is_due(self, auth_client, user, series):
        today = local_today(user)
        habit = follower(user, series, today)
        line = f"/api/v1/calendar/days/{today}/habits/{habit.id}"
        assert auth_client.get(line).json()["is_due_today"] is False
        noon = local_midnight(user, today) + timedelta(hours=12)
        CalendarEventInstance.objects.create(
            user=user,
            series=series,
            external_id="today",
            start_at=noon,
            end_at=noon + timedelta(hours=1),
        )
        assert auth_client.get(line).json()["is_due_today"] is True

    def test_another_users_habit_answers_404(self, auth_client, other_user):
        theirs = follower(other_user, make_series(other_user), timezone.now().date())
        url = f"/api/v1/habits/{theirs.id}"
        assert auth_client.get(url).status_code == 404
        assert auth_client.patch(url, {"minimum": 45}, format="json").status_code == 404
