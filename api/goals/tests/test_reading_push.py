"""Outcome metric readings pushed offline (flow 20, decision 4)."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest

from core.models import SyncTombstone
from goals.models import MetricReading
from goals.tests.test_goal_follow_and_close import (
    TODAY,
    area_habit,
    create,
    get,
    outcome,
    record,
)
from tracking.services.sync import pull
from tracking.tests.helpers import subcategory

pytestmark = pytest.mark.django_db
PUSH = "/api/v1/sync/push"
T0 = datetime(2026, 11, 18, 10, tzinfo=UTC)


@pytest.fixture(autouse=True)
def _now(mid_month):
    subcategory()


def push(client, *operations):
    response = client.post(
        PUSH,
        {"device_id": "d-1", "operations": list(operations)},
        format="json",
        HTTP_IDEMPOTENCY_KEY=uuid.uuid4().hex,
    )
    assert response.status_code == 200, response.json()
    return response.json()["results"]


def upsert(metric, value, at=T0, day=TODAY, reading_id=None, **extra):
    return {
        "entity": "metric_reading",
        "op": "upsert",
        "data": {
            "id": reading_id or str(uuid.uuid4()),
            "metric": metric,
            "local_date": day.isoformat(),
            "value": value,
            "updated_at": at.isoformat(),
            **extra,
        },
    }


def delete(reading_id, at):
    return {
        "entity": "metric_reading",
        "op": "delete",
        "data": {"id": reading_id, "updated_at": at.isoformat()},
    }


@pytest.fixture
def goal(auth_client):
    return create(auth_client)


@pytest.fixture
def metric(goal):
    return goal["metrics"][0]["id"]


class TestPushedReadings:
    def test_a_new_reading_is_applied_and_moves_the_goal(self, auth_client, goal, metric):
        op = upsert(metric, 1700, note="Offline")
        [result] = push(auth_client, op)
        assert result["status"] == "applied"
        assert result["id"] == op["data"]["id"]
        assert result["server_version"]["value"] == 1700
        assert result["server_version"]["note"] == "Offline"
        reading = MetricReading.objects.get(id=op["data"]["id"])
        assert reading.updated_at == T0
        assert get(auth_client, goal["id"])["metrics"][0]["current_value"] == 1700

    def test_a_replay_is_a_duplicate(self, auth_client, metric):
        op = upsert(metric, 1700)
        push(auth_client, op)
        [again] = push(auth_client, op)
        assert again["status"] == "duplicate"
        assert MetricReading.objects.filter(is_start=False).count() == 1

    def test_newer_edits_win_and_older_ones_conflict(self, auth_client, metric):
        op = upsert(metric, 1700)
        reading_id = op["data"]["id"]
        push(auth_client, op)
        later = upsert(metric, 1800, at=T0 + timedelta(minutes=5), reading_id=reading_id)
        [applied] = push(auth_client, later)
        assert applied["status"] == "applied"
        older = upsert(metric, 1650, at=T0 + timedelta(minutes=1), reading_id=reading_id)
        [conflict] = push(auth_client, older)
        assert conflict["status"] == "conflict"
        assert conflict["server_version"]["value"] == 1800
        assert MetricReading.objects.get(id=reading_id).value == 1800

    def test_a_second_id_for_the_same_day_replaces_the_value(self, auth_client, metric):
        first = record(auth_client, metric, TODAY, 1300).json()
        op = upsert(metric, 1400, at=datetime(2026, 11, 18, 13, tzinfo=UTC))
        [result] = push(auth_client, op)
        assert result["status"] == "applied"
        assert result["id"] == first["id"]
        assert result["server_version"]["value"] == 1400
        assert not MetricReading.objects.filter(id=op["data"]["id"]).exists()

    def test_an_older_second_id_for_the_same_day_conflicts(self, auth_client, metric):
        first = record(auth_client, metric, TODAY, 1300).json()
        [result] = push(auth_client, upsert(metric, 1400, at=T0))
        assert result["status"] == "conflict"
        assert result["id"] == first["id"]
        assert MetricReading.objects.get(id=first["id"]).value == 1300

    def test_a_delete_removes_it_and_stays_deleted(self, auth_client, user, goal, metric):
        op = upsert(metric, 1700)
        reading_id = op["data"]["id"]
        push(auth_client, op)
        page = pull(user, None, 500)
        [deleted] = push(auth_client, delete(reading_id, T0 + timedelta(minutes=1)))
        assert deleted["status"] == "applied"
        assert deleted["id"] == reading_id
        assert get(auth_client, goal["id"])["metrics"][0]["current_value"] == 1200
        later = pull(user, page["next_cursor"], 500)["changes"]
        assert [(c["entity"], c["op"], str(c["id"])) for c in later if c["op"] == "delete"] == [
            ("metric_reading", "delete", reading_id)
        ]
        [stale] = push(auth_client, op)
        assert (stale["status"], stale["code"]) == ("rejected", "not_found")
        assert SyncTombstone.objects.filter(object_id=reading_id).count() == 1

    def test_an_older_delete_conflicts(self, auth_client, metric):
        op = upsert(metric, 1700, at=T0)
        push(auth_client, op)
        [result] = push(auth_client, delete(op["data"]["id"], T0 - timedelta(minutes=1)))
        assert result["status"] == "conflict"
        assert MetricReading.objects.filter(id=op["data"]["id"]).exists()

    def test_the_day_and_metric_cannot_change(self, auth_client, metric):
        op = upsert(metric, 1700)
        push(auth_client, op)
        moved = upsert(
            metric,
            1700,
            at=T0 + timedelta(minutes=1),
            day=TODAY - timedelta(days=1),
            reading_id=op["data"]["id"],
        )
        [result] = push(auth_client, moved)
        assert (result["status"], result["code"]) == ("rejected", "validation_error")
        assert "local_date" in result["errors"]


class TestRejectedReadings:
    def test_the_starting_value_is_protected(self, auth_client, metric):
        start = MetricReading.objects.get(is_start=True)
        later = T0 + timedelta(days=1)
        edit = upsert(metric, 1, at=later, day=start.local_date, reading_id=str(start.id))
        [edited, deleted] = push(auth_client, edit, delete(str(start.id), later))
        assert edited["code"] == deleted["code"] == "reading_is_start"
        assert MetricReading.objects.get(id=start.id).value == 1200

    def test_outside_the_counted_days(self, auth_client, metric):
        [result] = push(auth_client, upsert(metric, 1700, day=TODAY + timedelta(days=1)))
        assert (result["status"], result["code"]) == ("rejected", "validation_error")
        assert "local_date" in result["errors"]

    def test_percent_over_a_hundred(self, auth_client):
        data = create(
            auth_client, metrics=[outcome(unit="percent", start_value=10, minimum=50, target=80)]
        )
        [result] = push(auth_client, upsert(data["metrics"][0]["id"], 101))
        assert "value" in result["errors"]

    def test_process_metrics(self, auth_client, user):
        habit = area_habit(user)
        process = {
            "title": "Cumplimiento",
            "kind": "process",
            "process_source": "habit_compliance",
            "habit": str(habit.id),
            "minimum": 90,
            "target": 100,
        }
        data = create(auth_client, metrics=[outcome(), process], habits=[str(habit.id)])
        [result] = push(auth_client, upsert(data["metrics"][1]["id"], 50))
        assert result["code"] == "metric_not_outcome"

    def test_a_closed_goal(self, auth_client, goal, metric):
        from goals.models import Goal

        Goal.objects.filter(id=goal["id"]).update(status="approved")
        [result] = push(auth_client, upsert(metric, 1700))
        assert result["code"] == "goal_not_open"

    def test_other_users_rows_are_not_found(self, auth_client, api_client, other_user, metric):
        op = upsert(metric, 1700)
        push(auth_client, op)
        api_client.force_login(other_user)
        later = T0 + timedelta(minutes=1)
        theirs = upsert(metric, 1, at=later, reading_id=op["data"]["id"])
        [edited, created, deleted] = push(
            api_client, theirs, upsert(metric, 1), delete(op["data"]["id"], later)
        )
        assert edited["code"] == created["code"] == deleted["code"] == "not_found"
        assert MetricReading.objects.get(id=op["data"]["id"]).value == 1700

    def test_unknown_delete_is_not_found(self, auth_client):
        [result] = push(auth_client, delete(str(uuid.uuid4()), T0))
        assert result["code"] == "not_found"
