"""Changing the week start day (flow 04, decisions 3 and 4; R12)."""

from datetime import UTC, date, datetime, timedelta

import pytest

from accounts.models import User, WeekStartChange
from core.periods import Weeks, numbering_day, week_number
from habits.schedule import BIWEEKLY, WEEKLY, Schedule, biweekly_bounds, slots
from reports.services.builder import weeks_of
from tracking import scoring
from tracking.models import PeriodResult
from tracking.services.evaluation import evaluate_habit
from tracking.tests.helpers import log, make_habit, subcategory

pytestmark = pytest.mark.django_db

WEDNESDAY = date(2026, 12, 16)
SATURDAY = date(2026, 12, 19)
CHANGED = Weeks(((date.min, 0), (SATURDAY, 5)))


def noon(day: date) -> datetime:
    return datetime(day.year, day.month, day.day, 17, tzinfo=UTC)  # 12:00 in Bogota


def at(monkeypatch, day: date) -> datetime:
    now = noon(day)
    monkeypatch.setattr("django.utils.timezone.now", lambda: now)
    return now


@pytest.fixture(autouse=True)
def _wednesday(monkeypatch, user):
    at(monkeypatch, WEDNESDAY)
    user.timezone, user.week_start_day = "America/Bogota", 0
    user.save(update_fields=["timezone", "week_start_day"])
    subcategory()


def change(client, day):
    response = client.patch("/api/v1/me", {"week_start_day": day}, format="json")
    assert response.status_code == 200, response.json()
    return response.json()


def today_week(client):
    body = client.get("/api/v1/today").json()
    return body["week"]["start"], body["week"]["end"], len(body["week_days"])


class TestWeeks:
    def test_the_week_before_a_change_ends_the_day_before(self):
        assert CHANGED.bounds(WEDNESDAY) == (date(2026, 12, 14), date(2026, 12, 18))
        assert CHANGED.bounds(date(2026, 12, 10)) == (date(2026, 12, 7), date(2026, 12, 13))
        assert CHANGED.bounds(SATURDAY) == (SATURDAY, date(2026, 12, 25))
        assert CHANGED.bounds(date(2026, 12, 30)) == (date(2026, 12, 26), date(2027, 1, 1))

    def test_a_short_week_is_numbered_by_its_last_day(self):
        assert numbering_day(date(2026, 12, 14), date(2026, 12, 18)) == date(2026, 12, 18)
        assert numbering_day(date(2026, 12, 7), date(2026, 12, 13)) == date(2026, 12, 10)
        assert week_number(date(2026, 12, 14), date(2026, 12, 18)) == 51

    def test_x_times_a_week_is_prorated_in_the_short_week(self):
        schedule = Schedule(
            frequency=WEEKLY,
            start_date=date(2026, 12, 7),
            week_start_day=CHANGED,
            times_per_period=4,
        )
        required = {
            (slot.start, slot.end): slot.required for slot in slots(schedule, date(2026, 12, 20))
        }
        assert required == {
            (date(2026, 12, 7), date(2026, 12, 13)): 4,
            (date(2026, 12, 14), date(2026, 12, 18)): 3,  # ceil(4 x 5 / 7)
            (SATURDAY, date(2026, 12, 25)): 4,
        }

    def test_at_least_one_in_a_one_day_week(self):
        weeks = Weeks(((date.min, 0), (date(2026, 12, 15), 1)))
        schedule = Schedule(
            frequency=WEEKLY, start_date=date(2026, 12, 7), week_start_day=weeks, times_per_period=2
        )
        first = [s for s in slots(schedule, date(2026, 12, 15)) if s.start == date(2026, 12, 14)]
        assert [(s.end, s.required) for s in first] == [(date(2026, 12, 14), 1)]

    def test_the_biweekly_window_ends_with_the_transition_week(self):
        schedule = Schedule(
            frequency=BIWEEKLY,
            start_date=date(2026, 11, 30),
            week_start_day=CHANGED,
            schedule_days=(1,),
        )
        assert biweekly_bounds(schedule, date(2026, 12, 2)) == (
            date(2026, 11, 30),
            date(2026, 12, 13),
        )
        assert biweekly_bounds(schedule, WEDNESDAY) == (date(2026, 12, 14), date(2026, 12, 18))
        assert biweekly_bounds(schedule, date(2026, 12, 28)) == (SATURDAY, date(2027, 1, 1))


class TestChangingTheWeekStart:
    def test_the_new_weeks_start_on_the_next_chosen_day(self, auth_client, user, monkeypatch):
        body = change(auth_client, 5)
        assert body["week_start_day"] == 5
        assert body["week_starts"][-1] == {"effective_on": "2026-12-19", "day": 5}
        assert body["week_starts"][0]["day"] == 0
        assert today_week(auth_client) == ("2026-12-14", "2026-12-18", 5)
        at(monkeypatch, SATURDAY)
        assert today_week(auth_client) == ("2026-12-19", "2026-12-25", 7)

    def test_on_the_chosen_day_they_start_today(self, auth_client, monkeypatch):
        at(monkeypatch, SATURDAY)
        body = change(auth_client, 5)
        assert body["week_starts"][-1] == {"effective_on": "2026-12-19", "day": 5}
        assert today_week(auth_client) == ("2026-12-19", "2026-12-25", 7)

    def test_a_pending_change_is_replaced(self, auth_client, user):
        change(auth_client, 5)
        body = change(auth_client, 3)
        assert [w for w in body["week_starts"] if w["effective_on"] > "2026-12-16"] == [
            {"effective_on": "2026-12-17", "day": 3}
        ]
        back = change(auth_client, 0)
        assert back["week_start_day"] == 0
        assert [w["day"] for w in back["week_starts"]] == [0]
        assert WeekStartChange.objects.filter(user=user).count() == 1

    def test_no_history_without_a_change(self, auth_client):
        body = change(auth_client, 0)
        assert body["week_starts"] == []

    def test_week_grid_and_reports_follow_the_history(self, auth_client, user):
        change(auth_client, 5)
        week = auth_client.get("/api/v1/week?start=2026-12-14").json()
        assert week["week"] == {"number": 51, "start": "2026-12-14", "end": "2026-12-18"}
        assert len(week["days"]) == 5
        assert auth_client.get("/api/v1/week?start=2026-12-21").status_code == 400
        fresh = User.objects.get(id=user.id)
        assert weeks_of(fresh, date(2026, 12, 1), date(2026, 12, 31)) == [
            (date(2026, 11, 30), date(2026, 12, 6)),
            (date(2026, 12, 7), date(2026, 12, 13)),
            (date(2026, 12, 14), date(2026, 12, 18)),
            (date(2026, 12, 19), date(2026, 12, 25)),
            (date(2026, 12, 26), date(2027, 1, 1)),
        ]


class TestEvaluationAcrossTheChange:
    def test_closed_weeks_keep_their_boundaries(self, auth_client, user, monkeypatch):
        habit = make_habit(user, date(2026, 11, 30), unit="yes_no")
        for offset in range(21):
            log(habit, date(2026, 11, 30) + timedelta(days=offset))
        evaluate_habit(habit, noon(WEDNESDAY))
        change(auth_client, 5)
        evaluate_habit(habit, at(monkeypatch, date(2026, 12, 21)))
        weeks = list(
            PeriodResult.objects.filter(habit=habit, horizon="week")
            .order_by("period_start")
            .values_list("period_start", "period_end")
        )
        assert weeks == [
            (date(2026, 11, 30), date(2026, 12, 6)),
            (date(2026, 12, 7), date(2026, 12, 13)),
            (date(2026, 12, 14), date(2026, 12, 18)),
        ]

    def test_the_transition_week_needs_the_prorated_count(self, auth_client, user, monkeypatch):
        habit = make_habit(
            user, date(2026, 12, 7), unit="yes_no", frequency="weekly", times_per_period=4
        )
        change(auth_client, 5)
        for day in (14, 15, 16):
            log(habit, date(2026, 12, day))
        evaluate_habit(habit, at(monkeypatch, date(2026, 12, 21)))
        week = PeriodResult.objects.get(
            habit=habit, horizon="week", period_start=date(2026, 12, 14)
        )
        assert week.period_end == date(2026, 12, 18)
        assert week.state in (scoring.APPROVED, scoring.APPROVED_TARGET)
