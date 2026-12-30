"""Flow 14: follow a goal (readings, progress, pace) and close it (coins, lock,
habits, archive and reschedule)."""

from datetime import UTC, date, datetime, timedelta

import pytest

from core.enums import NotificationType
from gamification.models import CoinTransaction, GoalLock
from goals.models import Goal, GoalMetric, MetricReading
from goals.services.progress import expected_pct
from habits.models import Habit
from notifications.models import Notification
from tracking.services.evaluation import evaluate_habit, evaluate_user
from tracking.services.sync import pull
from tracking.tests.helpers import log, make_habit, subcategory

pytestmark = pytest.mark.django_db
URL = "/api/v1/goals"
# The goal is created on Wednesday 18-11-2026: it counts from that day to 30-11-2026,
# its closing window runs 01-12 to 03-12 and the job closes it from 04-12.
TODAY = date(2026, 11, 18)
MONTH = date(2026, 11, 1)
NEXT_MONTH = date(2026, 12, 1)
DEADLINE = date(2026, 11, 30)


def at(monkeypatch, day: date) -> None:
    now = datetime(day.year, day.month, day.day, 12, tzinfo=UTC)
    monkeypatch.setattr("django.utils.timezone.now", lambda: now)


def outcome(**over):
    metric = {
        "title": "Seguidores",
        "kind": "outcome",
        "unit": "times",
        "direction": "up",
        "start_value": 1200,
        "minimum": 1500,
        "target": 2000,
    }
    metric.update(over)
    return metric


def create(client, **over):
    data = {
        "horizon": "monthly",
        "period_start": MONTH.isoformat(),
        "area": "health",
        "title": "Correr una carrera",
        "why": "Quiero sentirme fuerte",
        "verification": "El registro de la carrera",
        "metrics": [outcome()],
    }
    data.update(over)
    response = client.post(URL, data, format="json")
    assert response.status_code == 201, response.json()
    return response.json()


def area_habit(user, **config):
    sub = (
        subcategory()
        .__class__.objects.live()
        .filter(user__isnull=True, polarity="build", category__area__key="health")
        .order_by("category__sort_order", "sort_order")
        .first()
    )
    return make_habit(user, TODAY - timedelta(days=10), subcategory=sub, **config)


def record(client, metric_id, day, value, **extra):
    return client.post(
        f"/api/v1/goal-metrics/{metric_id}/readings",
        {"local_date": day.isoformat(), "value": value, **extra},
        format="json",
    )


def get(client, goal_id):
    return client.get(f"{URL}/{goal_id}").json()


@pytest.fixture(autouse=True)
def _now(mid_month):
    subcategory()


class TestProgress:
    def test_expected_pace_counts_the_days_gone(self, auth_client, user, monkeypatch):
        data = create(auth_client)
        assert data["first_day"] == "2026-11-18"
        assert data["closing_ends_on"] == "2026-12-03"
        assert data["expected_pct"] == 0
        goal = Goal.objects.get(id=data["id"])
        assert float(expected_pct(goal, DEADLINE)) == pytest.approx(92.31)
        assert expected_pct(goal, NEXT_MONTH) == 100
        at(monkeypatch, DEADLINE)
        assert get(auth_client, data["id"])["expected_pct"] == pytest.approx(92.31)

    def test_outcome_progress_from_the_start_and_capped(self, auth_client):
        data = create(auth_client)
        metric = data["metrics"][0]["id"]
        record(auth_client, metric, TODAY, 1500)
        goal = get(auth_client, data["id"])
        row = goal["metrics"][0]
        assert (row["current_value"], row["progress_pct"]) == (1500, 37.5)
        assert (row["reached_minimum"], row["reached_target"]) == (True, False)
        assert goal["progress_pct"] == 37.5
        record(auth_client, metric, TODAY, 2600)
        row = get(auth_client, data["id"])["metrics"][0]
        assert (row["progress_pct"], row["reached_target"]) == (100, True)

    def test_a_down_metric_progresses_as_it_falls(self, auth_client):
        down = outcome(title="Peso", direction="down", start_value=80, minimum=75, target=70)
        data = create(auth_client, metrics=[down])
        record(auth_client, data["metrics"][0]["id"], TODAY, 72)
        row = get(auth_client, data["id"])["metrics"][0]
        assert row["progress_pct"] == 80
        assert (row["reached_minimum"], row["reached_target"]) == (True, False)
        record(auth_client, data["metrics"][0]["id"], TODAY, 85)
        assert get(auth_client, data["id"])["metrics"][0]["progress_pct"] == 0

    def test_process_metrics_follow_the_habit_logs(self, auth_client, user):
        habit = area_habit(user, unit="minutes", minimum=30, target=60)
        metrics = [
            {
                "title": "Cumplimiento",
                "kind": "process",
                "process_source": "habit_compliance",
                "habit": str(habit.id),
                "minimum": 90,
                "target": 100,
            },
            {
                "title": "Total",
                "kind": "process",
                "process_source": "habit_total",
                "habit": str(habit.id),
                "minimum": 300,
                "target": 600,
            },
        ]
        data = create(auth_client, metrics=metrics, habits=[str(habit.id)])
        log(habit, TODAY - timedelta(days=1), 90)  # before the first counted day
        log(habit, TODAY, 40)
        log(habit, TODAY + timedelta(days=1), 10)
        evaluate_habit(habit)
        compliance, total = get(auth_client, data["id"])["metrics"]
        assert compliance["current_value"] == 100 // 13  # 1 of 13 due days met
        assert total["current_value"] == 50
        assert total["progress_pct"] == pytest.approx(8.33)


class TestPaceNotice:
    """Flow 18 decision 6."""

    def test_one_notice_once_half_the_days_are_gone_behind_the_pace(
        self, auth_client, user, monkeypatch
    ):
        data = create(auth_client)
        at(monkeypatch, date(2026, 11, 24))  # 6 of 13 days gone
        evaluate_user(user)
        assert not Notification.objects.filter(type=NotificationType.GOAL_PROGRESS).exists()
        at(monkeypatch, date(2026, 11, 25))  # 7 of 13
        evaluate_user(user)
        evaluate_user(user)
        notice = Notification.objects.get(type=NotificationType.GOAL_PROGRESS)
        assert notice.payload == {
            "goal_id": data["id"],
            "progress_pct": "0.00",
            "expected_pct": "53.85",
        }

    def test_no_notice_on_pace(self, auth_client, user, monkeypatch):
        data = create(auth_client)
        record(auth_client, data["metrics"][0]["id"], TODAY, 2000)
        at(monkeypatch, date(2026, 11, 25))
        evaluate_user(user)
        assert not Notification.objects.filter(type=NotificationType.GOAL_PROGRESS).exists()


class TestReadings:
    def test_one_value_per_day_replaces_the_earlier_one(self, auth_client):
        data = create(auth_client)
        metric = data["metrics"][0]["id"]
        first = record(auth_client, metric, TODAY, 1300, note="Primera")
        assert first.status_code == 201
        again = record(auth_client, metric, TODAY, 1350)
        assert again.status_code == 200
        assert again.json()["id"] == first.json()["id"]
        assert again.json()["note"] is None
        rows = auth_client.get(f"/api/v1/goal-metrics/{metric}/readings").json()
        assert [(r["value"], r["is_start"]) for r in rows] == [(1350, False), (1200, True)]

    def test_readings_stay_inside_the_counted_days(self, auth_client, monkeypatch):
        data = create(auth_client)
        metric = data["metrics"][0]["id"]
        for day in (TODAY - timedelta(days=1), TODAY + timedelta(days=1)):
            response = record(auth_client, metric, day, 1300)
            assert response.status_code == 400
            assert "local_date" in response.json()["errors"]
        at(monkeypatch, date(2026, 12, 2))  # inside the closing window
        assert record(auth_client, metric, DEADLINE, 1600).status_code == 201
        assert record(auth_client, metric, date(2026, 12, 1), 1600).status_code == 400

    def test_percent_readings_go_up_to_a_hundred(self, auth_client):
        metric = outcome(unit="percent", start_value=10, minimum=50, target=80)
        data = create(auth_client, metrics=[metric])
        response = record(auth_client, data["metrics"][0]["id"], TODAY, 101)
        assert response.status_code == 400

    def test_process_metrics_take_no_readings(self, auth_client, user):
        habit = area_habit(user)
        metric = {
            "title": "Cumplimiento",
            "kind": "process",
            "process_source": "habit_compliance",
            "habit": str(habit.id),
            "minimum": 90,
            "target": 100,
        }
        data = create(auth_client, metrics=[outcome(), metric], habits=[str(habit.id)])
        response = record(auth_client, data["metrics"][1]["id"], TODAY, 50)
        assert response.status_code == 422
        assert response.json()["code"] == "metric_not_outcome"

    def test_the_starting_value_is_never_deleted(self, auth_client):
        data = create(auth_client)
        metric = data["metrics"][0]["id"]
        start = MetricReading.objects.get(is_start=True)
        response = auth_client.delete(f"/api/v1/metric-readings/{start.id}")
        assert response.status_code == 409
        assert response.json()["code"] == "reading_is_start"
        reading = record(auth_client, metric, TODAY, 1700).json()
        assert auth_client.delete(f"/api/v1/metric-readings/{reading['id']}").status_code == 204
        assert get(auth_client, data["id"])["metrics"][0]["current_value"] == 1200

    def test_readings_are_pulled_and_deletions_leave_a_tombstone(self, auth_client, user):
        data = create(auth_client)
        reading = record(auth_client, data["metrics"][0]["id"], TODAY, 1700).json()
        page = pull(user, None, 500)
        pulled = [c for c in page["changes"] if c["entity"] == "metric_reading"]
        assert {c["data"]["value"] for c in pulled} == {1200, 1700}
        auth_client.delete(f"/api/v1/metric-readings/{reading['id']}")
        later = pull(user, page["next_cursor"], 500)["changes"]
        deleted = [(c["entity"], c["op"], str(c["id"])) for c in later if c["op"] == "delete"]
        assert deleted == [("metric_reading", "delete", reading["id"])]

    def test_other_users_metrics_are_not_found(self, auth_client, api_client, other_user):
        data = create(auth_client)
        metric = data["metrics"][0]["id"]
        reading = record(auth_client, metric, TODAY, 1700).json()
        api_client.force_login(other_user)
        assert api_client.get(f"/api/v1/goal-metrics/{metric}/readings").status_code == 404
        assert record(api_client, metric, TODAY, 1800).status_code == 404
        assert api_client.delete(f"/api/v1/metric-readings/{reading['id']}").status_code == 404
        assert api_client.post(f"{URL}/{data['id']}/close").status_code == 404


class TestClosing:
    def test_not_before_the_deadline(self, auth_client, monkeypatch):
        data = create(auth_client)
        at(monkeypatch, DEADLINE)
        response = auth_client.post(f"{URL}/{data['id']}/close")
        assert response.status_code == 409
        assert response.json()["code"] == "goal_not_due"

    def test_the_user_closes_inside_the_window(self, auth_client, user, monkeypatch):
        data = create(auth_client)
        record(auth_client, data["metrics"][0]["id"], TODAY, 1500)
        at(monkeypatch, date(2026, 12, 1))
        response = auth_client.post(f"{URL}/{data['id']}/close")
        assert response.status_code == 200
        goal = response.json()
        assert (goal["status"], goal["coins"]) == ("approved", 100)
        assert goal["closed_at"] is not None
        user.refresh_from_db()
        assert user.coin_balance == 100
        assert CoinTransaction.objects.get().goal_id == Goal.objects.get().id
        again = auth_client.post(f"{URL}/{data['id']}/close")
        assert again.json()["code"] == "goal_not_open"
        assert record(auth_client, data["metrics"][0]["id"], TODAY, 1600).status_code == 422
        patch = auth_client.patch(f"{URL}/{data['id']}", {"notes": "x"}, format="json")
        assert patch.json()["code"] == "goal_not_open"
        assert not Notification.objects.exists()

    def test_the_job_closes_after_the_window_once(
        self, auth_client, user, monkeypatch, django_capture_on_commit_callbacks
    ):
        data = create(auth_client)
        user.coin_balance = 500
        user.save()
        at(monkeypatch, date(2026, 12, 3))
        evaluate_user(user)
        assert Goal.objects.get().status == "active"
        at(monkeypatch, date(2026, 12, 4))
        with django_capture_on_commit_callbacks(execute=True):
            evaluate_user(user)
            evaluate_user(user)
        goal = get(auth_client, data["id"])
        assert (goal["status"], goal["coins"]) == ("failed", -200)
        user.refresh_from_db()
        assert user.coin_balance == 300
        assert CoinTransaction.objects.count() == 1
        notification = Notification.objects.get(type=NotificationType.GOAL_CLOSED)
        assert notification.type == NotificationType.GOAL_CLOSED
        assert notification.payload == {"goal_id": data["id"], "status": "failed"}
        assert not GoalLock.objects.exists()

    def test_sub_goals_close_with_the_parent(self, auth_client, user, monkeypatch):
        parent = create(auth_client)
        response = auth_client.post(
            URL,
            {
                "subgoal_of": parent["id"],
                "category": parent_category(),
                "title": "Bajar el ritmo",
                "why": "Para llegar",
                "verification": "El reloj",
                "metrics": [outcome(title="Kilómetros", start_value=0, minimum=10, target=20)],
            },
            format="json",
        )
        sub = response.json()["subgoals"][0]
        record(auth_client, sub["metrics"][0]["id"], TODAY, 12)
        user.coin_balance = 100
        user.save()
        at(monkeypatch, date(2026, 12, 4))
        evaluate_user(user)
        goal = get(auth_client, parent["id"])
        assert (goal["status"], goal["coins"]) == ("failed", -130)
        assert (goal["subgoals"][0]["status"], goal["subgoals"][0]["coins"]) == ("approved", 30)
        user.refresh_from_db()
        assert user.coin_balance == 0
        lock = GoalLock.objects.get()
        assert (lock.horizon, lock.uncovered_amount) == ("monthly", 70)
        locks = auth_client.get(f"{URL}/locks").json()
        assert locks == [
            {
                "horizon": "monthly",
                "price": 70,
                "goal": parent["id"],
                "created_at": locks[0]["created_at"],
            }
        ]

    def test_a_weekly_goal_never_locks(self, auth_client, user, monkeypatch):
        create(auth_client, horizon="weekly", period_start="2026-11-16")
        at(monkeypatch, date(2026, 11, 26))
        evaluate_user(user)
        goal = Goal.objects.get()
        assert (goal.status, goal.coins) == ("failed", 0)
        assert not GoalLock.objects.exists()

    def test_habits_leave_or_stay_as_their_link_says(self, auth_client, user, monkeypatch):
        data = create(auth_client)
        goal = Goal.objects.get(id=data["id"])
        free = area_habit(user)
        calendar = area_habit(user, unit="minutes", minimum=30, link_type="calendar")
        for habit in (free, calendar):
            auth_client.patch(f"/api/v1/habits/{habit.id}", {"goal": data["id"]}, format="json")
        assert set(Habit.objects.filter(goal=goal).values_list("id", flat=True)) == {
            free.id,
            calendar.id,
        }
        at(monkeypatch, date(2026, 12, 4))
        evaluate_user(user)
        free.refresh_from_db()
        calendar.refresh_from_db()
        assert (free.goal_id, free.horizon_days) == (None, 30)
        assert (calendar.goal_id, calendar.horizon_days) == (goal.id, 30)
        assert free.horizons.order_by("start_date").last().goal_id is None


def parent_category() -> str:
    from categories.models import LifeCategory

    return LifeCategory.objects.filter(area__key="health").order_by("sort_order").first().key


class TestArchive:
    def test_only_an_approved_goal_is_archived(self, auth_client, user, monkeypatch):
        data = create(auth_client)
        at(monkeypatch, date(2026, 12, 1))
        auth_client.post(f"{URL}/{data['id']}/close")
        response = auth_client.post(f"{URL}/{data['id']}/archive", {}, format="json")
        assert response.status_code == 422
        assert response.json()["code"] == "goal_not_approved"

    def test_archives_the_goal_and_the_chosen_habits(self, auth_client, user, monkeypatch):
        data = create(auth_client)
        kept, archived, outsider = area_habit(user), area_habit(user), area_habit(user)
        for habit in (kept, archived):
            auth_client.patch(f"/api/v1/habits/{habit.id}", {"goal": data["id"]}, format="json")
        record(auth_client, data["metrics"][0]["id"], TODAY, 1500)
        at(monkeypatch, date(2026, 12, 1))
        auth_client.post(f"{URL}/{data['id']}/close")
        url = f"{URL}/{data['id']}/archive"
        refused = auth_client.post(url, {"habits": [str(outsider.id)]}, format="json")
        assert refused.json()["code"] == "goal_branch_mismatch"
        response = auth_client.post(url, {"habits": [str(archived.id)]}, format="json")
        assert response.status_code == 200
        assert response.json()["status"] == "archived"
        statuses = dict(Habit.objects.values_list("id", "status"))
        assert (statuses[kept.id], statuses[archived.id]) == ("active", "archived")

    def _archived(self, client, user, monkeypatch) -> dict:
        data = create(client)
        habit = area_habit(user)
        client.patch(f"/api/v1/habits/{habit.id}", {"goal": data["id"]}, format="json")
        sub = client.post(
            URL,
            {
                "subgoal_of": data["id"],
                "category": parent_category(),
                "title": "Entrenar",
                "why": "Para llegar",
                "verification": "El reloj",
                "metrics": [outcome()],
            },
            format="json",
        )
        assert sub.status_code == 201, sub.json()
        for metric in GoalMetric.objects.filter(user=user):
            record(client, metric.id, TODAY, 1500)
        at(monkeypatch, date(2026, 12, 1))
        client.post(f"{URL}/{data['id']}/close")
        response = client.post(
            f"{URL}/{data['id']}/archive", {"habits": [str(habit.id)]}, format="json"
        )
        assert response.json()["status"] == "archived", response.json()
        return response.json()

    def test_restores_the_goal_and_its_subgoals_and_nothing_else(
        self, auth_client, user, monkeypatch
    ):
        data = self._archived(auth_client, user, monkeypatch)
        coins = CoinTransaction.objects.filter(user=user).count()
        url = f"{URL}/{data['id']}/unarchive"
        for _again in range(2):  # a retry answers the same
            response = auth_client.post(url)
            assert response.status_code == 200, response.json()
            assert response.json()["status"] == "approved"
            assert [item["status"] for item in response.json()["subgoals"]] == ["approved"]
            assert response.json()["coins"] == data["coins"]
        assert CoinTransaction.objects.filter(user=user).count() == coins
        assert Habit.objects.get(user=user).status == "archived"

    def test_restoring_leaves_a_goal_that_is_not_archived_alone(self, auth_client):
        data = create(auth_client)
        response = auth_client.post(f"{URL}/{data['id']}/unarchive")
        assert (response.status_code, response.json()["status"]) == (200, "active")

    def test_lists_the_archived_goals_of_every_period(self, auth_client, user, monkeypatch):
        data = self._archived(auth_client, user, monkeypatch)
        at(monkeypatch, date(2027, 3, 1))
        auth_client.force_authenticate(user)  # the session of November has expired
        assert auth_client.get(URL).json() == []
        response = auth_client.get(URL, {"status": "archived"})
        assert [goal["id"] for goal in response.json()] == [data["id"]]
        assert auth_client.get(URL, {"status": "approved"}).json() == []
        assert auth_client.get(URL, {"status": "gone"}).status_code == 400

    def test_archived_goals_of_another_user_are_out_of_reach(
        self, auth_client, other_user, user, monkeypatch
    ):
        data = self._archived(auth_client, user, monkeypatch)
        auth_client.force_authenticate(other_user)
        assert auth_client.get(URL, {"status": "archived"}).json() == []
        assert auth_client.post(f"{URL}/{data['id']}/unarchive").status_code == 404


class TestReschedule:
    def _failed(self, auth_client, user, monkeypatch, **over):
        data = create(auth_client, **over)
        at(monkeypatch, date(2026, 12, 4))
        evaluate_user(user)
        return data

    def test_into_the_next_free_period(self, auth_client, user, monkeypatch):
        old = create(auth_client)
        calendar = area_habit(user, unit="minutes", minimum=30, link_type="calendar")
        auth_client.patch(f"/api/v1/habits/{calendar.id}", {"goal": old["id"]}, format="json")
        user.coin_balance = 1000  # covers the penalty and the failed days: no lock
        user.save()
        at(monkeypatch, date(2026, 12, 4))
        evaluate_user(user)
        new = create(
            auth_client,
            rescheduled_from=old["id"],
            period_start=NEXT_MONTH.isoformat(),
            metrics=[outcome(start_value=1300)],
        )
        previous = get(auth_client, old["id"])
        assert (previous["status"], previous["rescheduled_to"]) == ("rescheduled", new["id"])
        assert new["habits"] == [str(calendar.id)]
        assert new["first_day"] == "2026-12-04"
        again = auth_client.post(
            URL,
            {
                "rescheduled_from": old["id"],
                "horizon": "quarterly",
                "period_start": "2027-01-01",
                "area": "health",
                "title": "Otra vez",
                "why": "x",
                "verification": "x",
                "metrics": [outcome()],
            },
            format="json",
        )
        assert again.json()["code"] == "goal_not_reschedulable"

    def test_only_a_failed_goal(self, auth_client, user):
        old = create(auth_client)
        response = auth_client.post(
            URL,
            {
                "rescheduled_from": old["id"],
                "horizon": "monthly",
                "period_start": NEXT_MONTH.isoformat(),
                "area": "health",
                "title": "Otra vez",
                "why": "x",
                "verification": "x",
                "metrics": [outcome()],
            },
            format="json",
        )
        assert response.status_code == 422
        assert response.json()["code"] == "goal_not_reschedulable"

    def test_refused_while_the_horizon_is_locked(self, auth_client, user, monkeypatch):
        old = self._failed(auth_client, user, monkeypatch)
        assert GoalLock.objects.exists()
        response = auth_client.post(
            URL,
            {
                "rescheduled_from": old["id"],
                "horizon": "monthly",
                "period_start": NEXT_MONTH.isoformat(),
                "area": "health",
                "title": "Otra vez",
                "why": "x",
                "verification": "x",
                "metrics": [outcome()],
            },
            format="json",
        )
        assert response.status_code == 409
        assert response.json()["code"] == "goal_creation_locked"
        assert GoalMetric.objects.filter(goal__status="rescheduled").count() == 0


class TestRescheduleWithSubgoals:
    """One operation: the goal, its sub-goals and the moves of their habits (decision 7)."""

    @pytest.fixture
    def failed(self, auth_client, user, monkeypatch):
        """A failed goal with a free habit, and a sub-goal with a free and a calendar habit."""
        user.coin_balance = 100000  # covers the penalties: no lock
        user.save()
        old = create(auth_client)
        free = area_habit(user, unit="minutes", minimum=30, target=60)
        sub_free = area_habit(user, unit="minutes", minimum=30, target=60)
        calendar = area_habit(user, unit="minutes", minimum=30, link_type="calendar")
        auth_client.patch(f"/api/v1/habits/{free.id}", {"goal": old["id"]}, format="json")
        response = auth_client.post(
            URL,
            {
                "subgoal_of": old["id"],
                **self.subgoal(sub_free, calendar, metric=self.compliance(sub_free)),
            },
            format="json",
        )
        assert response.status_code == 201, response.json()
        at(monkeypatch, date(2026, 12, 4))
        evaluate_user(user)
        self.free, self.sub_free, self.calendar = free, sub_free, calendar
        return get(auth_client, old["id"])

    def compliance(self, habit):
        return {
            "title": "Constancia",
            "kind": "process",
            "process_source": "habit_compliance",
            "habit": str(habit.id),
            "minimum": 90,
            "target": 100,
        }

    def subgoal(self, *habits, metric=None, **over):
        return {
            "category": habits[0].subcategory.category.key,
            "title": "Dormir mejor",
            "why": "Para rendir",
            "verification": "El registro",
            "metrics": [metric or outcome()],
            "habits": [str(h.id) for h in habits],
            **over,
        }

    def body(self, old, **over):
        return {
            "horizon": "monthly",
            "period_start": NEXT_MONTH.isoformat(),
            "area": "health",
            "title": "Correr una carrera",
            "why": "Quiero sentirme fuerte",
            "verification": "El registro",
            "metrics": [outcome(start_value=1300)],
            "habits": [],
            "rescheduled_from": old["id"],
            **over,
        }

    def post(self, client, body, key=None):
        headers = {"HTTP_IDEMPOTENCY_KEY": key} if key else {}
        return client.post(URL, body, format="json", **headers)

    def test_a_closed_goal_still_names_the_habits_it_had(self, auth_client, user, failed):
        assert failed["habits"] == []
        assert failed["period_habits"] == [str(self.free.id)]
        sub = failed["subgoals"][0]
        assert sub["habits"] == [str(self.calendar.id)]
        assert set(sub["period_habits"]) == {str(self.sub_free.id), str(self.calendar.id)}
        # One taken by another goal, or archived, is no longer offered.
        other = create(auth_client, horizon="weekly", period_start="2026-11-30")
        auth_client.patch(f"/api/v1/habits/{self.free.id}", {"goal": other["id"]}, format="json")
        auth_client.post(f"/api/v1/habits/{self.sub_free.id}/archive")
        after = get(auth_client, failed["id"])
        assert after["period_habits"] == []
        assert after["subgoals"][0]["period_habits"] == [str(self.calendar.id)]

    def test_goal_sub_goals_and_habits_are_saved_together(self, auth_client, failed):
        response = self.post(
            auth_client,
            self.body(
                failed,
                habits=[str(self.free.id)],
                metrics=[outcome(), self.compliance(self.sub_free)],
                subgoals=[
                    self.subgoal(
                        self.sub_free, self.calendar, metric=self.compliance(self.sub_free)
                    )
                ],
            ),
        )
        assert response.status_code == 201, response.json()
        new = response.json()
        assert new["habits"] == [str(self.free.id)]
        (sub,) = new["subgoals"]
        assert set(sub["habits"]) == {str(self.sub_free.id), str(self.calendar.id)}
        assert sub["metrics"][0]["habit"] == str(self.sub_free.id)
        old = get(auth_client, failed["id"])
        assert (old["status"], old["rescheduled_to"]) == ("rescheduled", new["id"])

    @pytest.mark.parametrize(
        ("over", "status", "field"),
        [
            ({"metrics": [outcome(start_value=1600)]}, 400, "subgoals.1.metrics.0.minimum"),
            ({"title": "Dormir 8 horas"}, 400, "subgoals.1.title"),
            ({"category": "unknown"}, 422, None),
        ],
    )
    def test_an_invalid_sub_goal_saves_nothing(self, auth_client, failed, over, status, field):
        good = self.subgoal(self.sub_free)
        bad = {**self.subgoal(self.calendar), **over}
        before = Goal.objects.count()
        response = self.post(
            auth_client, self.body(failed, habits=[str(self.free.id)], subgoals=[good, bad])
        )
        assert response.status_code == status
        if field:
            assert list(response.json()["errors"]) == [field]
        assert Goal.objects.count() == before
        assert get(auth_client, failed["id"]) == failed
        self.free.refresh_from_db()
        assert self.free.goal_id is None

    def test_a_retry_answers_the_goal_it_created(self, auth_client, failed):
        body = self.body(failed, subgoals=[self.subgoal(self.sub_free)])
        first = self.post(auth_client, body, key="reschedule-1")
        again = self.post(auth_client, body, key="reschedule-1")
        assert (first.status_code, again.status_code) == (201, 201)
        assert again.json()["id"] == first.json()["id"]
        assert Goal.objects.filter(period_start=NEXT_MONTH, subgoal_of=None).count() == 1
        other = self.post(auth_client, {**body, "title": "Otra"}, key="reschedule-1")
        assert other.json()["code"] == "idempotency_key_reused"

    def test_a_calendar_habit_left_out_waits_on_the_failed_goal(self, auth_client, failed):
        response = self.post(auth_client, self.body(failed))
        assert response.json()["habits"] == []
        self.calendar.refresh_from_db()
        assert str(self.calendar.goal_id) == failed["subgoals"][0]["id"]

    def test_without_habits_the_calendar_ones_move(self, auth_client, failed):
        body = self.body(failed)
        del body["habits"]
        assert self.post(auth_client, body).json()["habits"] == [str(self.calendar.id)]

    def test_a_habit_goes_in_one_place(self, auth_client, failed):
        body = self.body(failed, habits=[str(self.free.id)], subgoals=[self.subgoal(self.free)])
        assert self.post(auth_client, body).json()["errors"]["habits"][0]["code"] == "duplicate"

    def test_only_a_reschedule_brings_sub_goals(self, auth_client, failed):
        body = self.body(failed, subgoals=[self.subgoal(self.free)])
        del body["rescheduled_from"]
        response = self.post(auth_client, body)
        assert response.json()["errors"]["subgoals"][0]["code"] == "not_allowed"

    def test_another_persons_habit_is_not_found(self, auth_client, other_user, failed):
        foreign = area_habit(other_user)
        body = self.body(failed, subgoals=[self.subgoal(foreign)])
        assert self.post(auth_client, body).status_code == 404
        assert get(auth_client, failed["id"])["status"] == "failed"
