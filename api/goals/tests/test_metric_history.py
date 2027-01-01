"""Flow 14, step 3: the value of a computed metric on each counted day."""

from datetime import UTC, date, datetime, timedelta

import pytest

from focus.models import BacklogItem
from focus.tests.test_backlog import add_item, calendar_habit
from goals.models import GoalMetric
from goals.services.progress import refresh_goal
from goals.tests.test_goal_follow_and_close import TODAY, URL, area_habit, at, create, outcome
from plans.models import Task
from plans.tests.test_savings_api import TestGoals as SavingsGoals
from plans.tests.test_savings_api import create as create_plan
from plans.tests.test_savings_api import guitar, move, ok
from tracking.services.evaluation import evaluate_habit
from tracking.tests.helpers import log, subcategory
from vision.tests.test_vision_api import clock, vision

pytestmark = pytest.mark.django_db
__all__ = ["clock", "vision"]  # fixtures of flow 21
# The goal counts from Wednesday 18-11-2026 to 30-11-2026: 13 days.
DAYS = 13


def process(source, **over):
    return {
        "title": "Proceso",
        "kind": "process",
        "process_source": source,
        "minimum": 50,
        "target": 100,
        **over,
    }


def history(client, metric):
    response = client.get(f"/api/v1/goal-metrics/{metric}/history")
    assert response.status_code == 200, response.json()
    return response.json()


def values(client, metric):
    """The values of each day, once the last one is the value of the metric."""
    rows = history(client, metric)
    assert rows[-1]["value"] == GoalMetric.objects.get(id=metric).current_value
    return [row["value"] for row in rows]


def noon(day: date) -> datetime:
    return datetime(day.year, day.month, day.day, 17, tzinfo=UTC)


def date_rows(model, title, added, done=None):
    """Moves a row to the days it was added and done."""
    model.objects.filter(title=title).update(
        created_at=noon(added), done_at=noon(done) if done else None
    )


class TestMetricHistory:
    @pytest.fixture(autouse=True)
    def _now(self, mid_month):
        subcategory()

    def of_habit(self, client, habit, source, **over):
        metric = process(source, habit=str(habit.id), **over)
        return create(client, metrics=[metric], habits=[str(habit.id)])["metrics"][0]["id"]

    def test_needs_a_session_and_its_owner(self, auth_client, api_client, other_user):
        metric = create(auth_client)["metrics"][0]["id"]
        url = f"/api/v1/goal-metrics/{metric}/history"
        assert api_client.get(url).status_code in (401, 403)
        api_client.force_login(other_user)
        assert api_client.get(url).status_code == 404

    def test_an_outcome_metric_has_none(self, auth_client):
        assert history(auth_client, create(auth_client)["metrics"][0]["id"]) == []

    def test_habit_total_adds_up_day_by_day(self, auth_client, user, monkeypatch):
        habit = area_habit(user, unit="minutes", minimum=30, target=60)
        metric = self.of_habit(auth_client, habit, "habit_total", minimum=300, target=600)
        log(habit, TODAY - timedelta(days=1), 90)  # before the first counted day
        log(habit, TODAY, 40)
        log(habit, TODAY + timedelta(days=2), 10)
        at(monkeypatch, TODAY + timedelta(days=3))
        evaluate_habit(habit)
        assert values(auth_client, metric) == [40, 40, 50, 50]
        assert history(auth_client, metric)[0]["local_date"] == TODAY.isoformat()

    def test_compliance_is_over_every_due_day(self, auth_client, user, monkeypatch):
        habit = area_habit(user, unit="minutes", minimum=30, target=60)
        metric = self.of_habit(auth_client, habit, "habit_compliance")
        log(habit, TODAY, 40)
        log(habit, TODAY + timedelta(days=1), 10)
        log(habit, TODAY + timedelta(days=2), 30)
        at(monkeypatch, TODAY + timedelta(days=2))
        evaluate_habit(habit)
        once, twice = 100 // DAYS, 200 // DAYS
        assert values(auth_client, metric) == [once, once, twice]

    def test_compliance_of_times_a_week_stops_at_the_ones_due(self, auth_client, user, monkeypatch):
        habit = area_habit(
            user,
            unit="minutes",
            minimum=30,
            frequency="weekly",
            schedule_days=[1, 2, 3, 4, 5, 6, 7],
            times_per_period=2,
        )
        metric = self.of_habit(auth_client, habit, "habit_compliance")
        # The only whole week of the goal: 23 to 29 November.
        monday = date(2026, 11, 23)
        for offset in range(3):
            log(habit, monday + timedelta(days=offset), 30)
        at(monkeypatch, monday + timedelta(days=2))
        evaluate_habit(habit)
        assert values(auth_client, metric)[-4:] == [0, 50, 100, 100]

    def test_stops_at_the_deadline(self, auth_client, user, monkeypatch):
        habit = area_habit(user, unit="minutes", minimum=30)
        metric = self.of_habit(auth_client, habit, "habit_total")
        log(habit, TODAY, 40)
        at(monkeypatch, date(2026, 12, 2))
        evaluate_habit(habit)
        assert values(auth_client, metric) == [40] * DAYS

    def test_plan_progress_counts_what_was_there_each_day(self, auth_client, user, monkeypatch):
        habit = calendar_habit(user)
        metric = create(auth_client, metrics=[process("plan_progress")], habits=[str(habit.id)])[
            "metrics"
        ][0]
        for title in ("A", "B", "C", "Viejo"):
            add_item(auth_client, habit, title)
        before, next_day = TODAY - timedelta(days=5), TODAY + timedelta(days=1)
        date_rows(BacklogItem, "A", before, done=next_day)
        date_rows(BacklogItem, "B", TODAY)
        date_rows(BacklogItem, "C", TODAY + timedelta(days=2))
        date_rows(BacklogItem, "Viejo", before, done=before)  # done before the goal
        at(monkeypatch, TODAY + timedelta(days=2))
        row = GoalMetric.objects.get(id=metric["id"])
        refresh_goal(row.goal)
        assert values(auth_client, metric["id"]) == [0, 50, 33]

    def test_task_progress(self, auth_client, monkeypatch):
        goal = create(auth_client, metrics=[process("task_progress")])
        for title in ("A", "B"):
            added = auth_client.post(f"{URL}/{goal['id']}/tasks", {"title": title}, format="json")
            assert added.status_code == 201, added.json()
        date_rows(Task, "A", TODAY, done=TODAY + timedelta(days=1))
        at(monkeypatch, TODAY + timedelta(days=1))
        metric = GoalMetric.objects.get(id=goal["metrics"][0]["id"])
        refresh_goal(metric.goal)
        assert values(auth_client, metric.id) == [0, 50]

    def test_reads_its_source_once_whatever_the_days(
        self, auth_client, user, monkeypatch, django_assert_max_num_queries
    ):
        habit = area_habit(user, unit="minutes", minimum=30)
        metric = self.of_habit(auth_client, habit, "habit_compliance")
        for offset in range(DAYS):
            log(habit, TODAY + timedelta(days=offset), 30)
        at(monkeypatch, date(2026, 12, 1))
        evaluate_habit(habit)
        with django_assert_max_num_queries(12):
            assert len(history(auth_client, metric)) == DAYS

    def test_none_when_a_closed_goal_no_longer_adds_up(self, auth_client, user, monkeypatch):
        habit = area_habit(user, unit="minutes", minimum=30)
        metrics = [outcome(), process("habit_total", habit=str(habit.id))]
        goal = create(auth_client, metrics=metrics, habits=[str(habit.id)])
        metric = next(m["id"] for m in goal["metrics"] if m["kind"] == "process")
        log(habit, TODAY, 40)
        at(monkeypatch, date(2026, 12, 1))
        assert auth_client.post(f"{URL}/{goal['id']}/close").status_code == 200
        assert values(auth_client, metric) == [40] * DAYS
        log(habit, TODAY + timedelta(days=1), 5)
        evaluate_habit(habit)
        assert history(auth_client, metric) == []


def test_savings_total_follows_the_movements(vision, auth_client, clock):
    target = guitar(auth_client)["id"]
    plan = ok(create_plan(auth_client, target), 201)["plans"][0]["id"]
    saving = SavingsGoals()
    saving.clock = clock
    goal = ok(saving.goal(auth_client, target), 201)
    metric = goal["metrics"][0]["id"]
    clock(2026, 12, 30)
    assert history(auth_client, metric) == []  # its days have not started
    clock(2027, 1, 12)
    ok(move(auth_client, plan, 150_000, "2027-01-10"), 201)
    ok(move(auth_client, plan, -50_000, "2027-01-12"), 201)
    assert values(auth_client, metric) == [0] * 9 + [150_000, 150_000, 100_000]
