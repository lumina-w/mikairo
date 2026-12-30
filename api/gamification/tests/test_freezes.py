"""R19 and flow 19 decision 8: a freeze protects only today, and only a day that applies."""

from datetime import date, timedelta

import pytest

from core.enums import HabitKind
from gamification.models import CoinTransaction, FreezeStatus, StreakFreeze
from habits.models import HabitStatus
from tracking.models import PeriodResult
from tracking.services.evaluation import evaluate_habit
from tracking.tests.helpers import NOW, TODAY, days_before, log, make_habit

pytestmark = pytest.mark.django_db
DAY_URL = "/api/v1/store/streak-freezes/today"
TOMORROW = NOW + timedelta(days=1)


@pytest.fixture(autouse=True)
def _monday(user, monkeypatch):
    """Today is Monday 09-11-2026 in Bogota, the first day of the week."""
    user.timezone = "America/Bogota"
    user.week_start_day = 0
    user.save()
    monkeypatch.setattr("django.utils.timezone.now", lambda: NOW)


@pytest.fixture
def habit(user):
    return make_habit(user, days_before(7), minimum=1500, target=2000)


@pytest.fixture
def freezes(user):
    return [StreakFreeze.objects.create(user=user) for _ in range(3)]


def used(habit, day):
    return StreakFreeze.objects.create(
        user=habit.user, status=FreezeStatus.USED, used_on_habit=habit, used_on_date=day
    )


def protect(client, habit, day=TODAY):
    return client.post(
        f"/api/v1/habits/{habit.id}/streak-freeze", {"period_start": day.isoformat()}
    )


def reason_of(client, habit):
    """What the shop says of the habit; the apply call must refuse with the same code."""
    options = {o["habit"]: o for o in client.get(DAY_URL).json()["habits"]}
    option = options[str(habit.id)]
    assert option["can_protect"] is (option["reason"] is None)
    if option["reason"] is not None:
        assert protect(client, habit).json()["code"] == option["reason"]
    return option["reason"]


class TestOnlyToday:
    def test_today_is_protected_while_it_is_open(self, auth_client, habit, freezes):
        response = protect(auth_client, habit)
        assert response.status_code == 200, response.json()
        freeze = response.json()["freeze"]
        assert (freeze["status"], freeze["used_on_date"]) == ("used", TODAY.isoformat())
        assert freeze["used_on_habit"] == str(habit.id)
        assert not PeriodResult.objects.filter(habit=habit, period_start=TODAY).exists()

    @pytest.mark.parametrize("offset", [-2, -1, 1])
    def test_no_day_before_or_after(self, auth_client, habit, freezes, offset):
        response = protect(auth_client, habit, TODAY + timedelta(days=offset))
        assert response.status_code == 422 and response.json()["code"] == "freeze_not_today"
        assert not StreakFreeze.objects.filter(status=FreezeStatus.USED).exists()

    def test_today_follows_the_timezone_of_the_user(self, auth_client, user, habit, freezes):
        user.timezone = "Pacific/Kiritimati"  # already Tuesday there
        user.save()
        assert protect(auth_client, habit, TODAY).json()["code"] == "freeze_not_today"
        body = auth_client.get(DAY_URL).json()
        assert body["date"] == "2026-11-10" and body["closes_at"] == "2026-11-10T10:00:00Z"

    def test_the_day_closes_at_local_midnight(self, auth_client, habit):
        body = auth_client.get(DAY_URL).json()
        assert body["date"] == TODAY.isoformat() and body["closes_at"] == "2026-11-10T05:00:00Z"


class TestReasons:
    def test_a_due_day_not_met_yet(self, auth_client, habit):
        assert reason_of(auth_client, habit) is None

    @pytest.mark.parametrize(
        ("days", "reason"), [([1, 3, 5], None), ([2, 4], "freeze_day_not_due")]
    )
    def test_only_the_weekdays_it_is_due(self, auth_client, user, days, reason):
        habit = make_habit(user, days_before(7), minimum=1500, schedule_days=days)
        assert reason_of(auth_client, habit) == reason

    @pytest.mark.parametrize(
        "config",
        [
            {"frequency": "weekly", "schedule_days": [1, 2, 3, 4, 5, 6, 7], "times_per_period": 3},
            {"frequency": "biweekly", "schedule_days": [1]},
        ],
    )
    def test_a_habit_that_is_not_daily(self, auth_client, user, config):
        habit = make_habit(user, days_before(7), minimum=1500, **config)
        assert reason_of(auth_client, habit) == "freeze_habit_not_eligible"

    def test_a_habit_that_has_not_started(self, auth_client, user):
        habit = make_habit(user, TODAY + timedelta(days=1), minimum=1500)
        assert reason_of(auth_client, habit) == "freeze_day_not_due"

    def test_a_met_day(self, auth_client, habit):
        log(habit, TODAY, 1500)
        assert reason_of(auth_client, habit) == "period_not_failed"

    def test_a_quit_habit_only_past_its_limit(self, auth_client, user):
        habit = make_habit(user, days_before(7), kind=HabitKind.NEGATIVE, minimum=2, target=0)
        assert reason_of(auth_client, habit) == "period_not_failed"
        log(habit, TODAY, 3)
        assert reason_of(auth_client, habit) is None

    def test_an_already_protected_day(self, auth_client, habit):
        used(habit, TODAY)
        assert reason_of(auth_client, habit) == "period_already_protected"
        assert protect(auth_client, habit).status_code == 409

    def test_one_habit_per_day(self, auth_client, user, habit):
        used(make_habit(user, days_before(7), minimum=1500), TODAY)
        assert reason_of(auth_client, habit) == "freeze_day_taken"

    def test_one_day_per_week(self, auth_client, user, habit):
        user.week_start_day = 5  # the week started on Saturday 07-11
        user.save()
        used(habit, days_before(2))
        assert reason_of(auth_client, habit) == "freeze_week_used"

    def test_never_two_due_days_in_a_row(self, auth_client, habit):
        used(habit, days_before(1))  # Sunday, the week before
        assert reason_of(auth_client, habit) == "freeze_consecutive_day"

    def test_in_a_row_skips_the_days_that_are_not_due(self, auth_client, user):
        habit = make_habit(user, days_before(14), minimum=1500, schedule_days=[1, 3, 5])
        used(habit, days_before(3))  # Friday; the next due day is this Monday
        assert reason_of(auth_client, habit) == "freeze_consecutive_day"

    def test_without_a_freeze(self, auth_client, habit):
        assert protect(auth_client, habit).json()["code"] == "freeze_not_available"

    def test_archived_and_foreign_habits_are_not_listed(self, auth_client, user, other_user, habit):
        make_habit(user, days_before(7), minimum=1500, status=HabitStatus.ARCHIVED)
        theirs = make_habit(other_user, days_before(7), minimum=1500)
        body = auth_client.get(DAY_URL).json()
        assert [o["habit"] for o in body["habits"]] == [str(habit.id)]
        assert protect(auth_client, theirs).status_code == 404

    def test_needs_a_session(self, client):
        assert client.get(DAY_URL).status_code == 401


class TestAfterTheDayCloses:
    def test_a_missed_day_keeps_the_streak_and_still_deducts(
        self, auth_client, user, habit, freezes
    ):
        for n in range(1, 8):
            log(habit, days_before(n), 2000)
        evaluate_habit(habit, NOW)
        assert protect(auth_client, habit).json()["current_streak"] == 7
        evaluate_habit(habit, TOMORROW)
        habit.refresh_from_db()
        result = PeriodResult.objects.get(habit=habit, horizon="day", period_start=TODAY)
        assert result.protected_by_freeze and not result.met_minimum
        assert habit.current_streak == 7
        (penalty,) = CoinTransaction.objects.filter(period_start=TODAY)
        assert (penalty.reason, penalty.amount) == ("habit_failed", -4)

    def test_a_day_met_after_all_counts_and_the_freeze_stays_spent(
        self, auth_client, habit, freezes
    ):
        protect(auth_client, habit)
        entry = log(habit, TODAY, 2000)
        evaluate_habit(habit, TOMORROW)
        result = PeriodResult.objects.get(habit=habit, horizon="day", period_start=TODAY)
        assert result.met_target and not result.protected_by_freeze
        assert StreakFreeze.objects.filter(status=FreezeStatus.USED).count() == 1
        entry.delete()  # corrected later: the day is missed, and still protected
        evaluate_habit(habit, TOMORROW)
        result.refresh_from_db()
        assert result.protected_by_freeze and not result.met_minimum

    def test_the_protected_day_keeps_its_week(self, auth_client, habit, freezes):
        protect(auth_client, habit)
        for n in range(1, 7):
            log(habit, TODAY + timedelta(days=n), 1500)
        evaluate_habit(habit, NOW + timedelta(days=7))
        week = PeriodResult.objects.get(habit=habit, horizon="week", period_start=date(2026, 11, 9))
        assert week.met_minimum and not week.is_primary
