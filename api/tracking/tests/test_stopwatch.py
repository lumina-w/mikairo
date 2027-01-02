"""Stopwatch (flow 09, R28)."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest

from core.time import local_today
from gamification.models import CoinTransaction
from habits.services.habits import archive_habit, delete_habit
from tracking.models import HabitLog, LogSource, StopwatchRun, StopwatchStatus
from tracking.services.export import export_stopwatch_runs
from tracking.services.stopwatch import measured_minutes
from tracking.tests.helpers import make_habit

pytestmark = pytest.mark.django_db
URL = "/api/v1/stopwatch-runs"
PUSH = "/api/v1/sync/push"


@pytest.fixture
def today(user):
    return local_today(user)


@pytest.fixture
def reading(user, today):
    """A free habit measured in minutes."""
    return make_habit(user, today - timedelta(days=3), unit="minutes", minimum=20, target=30)


@pytest.fixture
def walk(user, today):
    """Steps with minutes as the informational extra unit, repeatable."""
    return make_habit(
        user,
        today - timedelta(days=3),
        unit="steps",
        minimum=5000,
        target=8000,
        extra_unit="minutes",
        repeatable=True,
        moments=["morning"],
    )


def start_payload(habit, day, started_at=None, **extra):
    started_at = started_at or datetime.now(UTC) - timedelta(minutes=40)
    data = {
        "id": str(uuid.uuid4()),
        "habit": str(habit.id),
        "local_date": str(day),
        "started_at": started_at.isoformat(),
        "updated_at": started_at.isoformat(),
    }
    data.update(extra)
    return data


def start(client, habit, day, **extra):
    response = client.post(URL, start_payload(habit, day, **extra), format="json")
    assert response.status_code == 201, response.json()
    return response.json()


def stop_payload(run, minutes=35, paused=300, **extra):
    started = datetime.fromisoformat(run["started_at"])
    data = {
        "stopped_at": (started + timedelta(seconds=40 * 60 + 20)).isoformat(),
        "paused_seconds": paused,
        "confirmed_minutes": minutes,
        "log_id": str(uuid.uuid4()),
    }
    data.update(extra)
    return data


class TestRounding:
    @pytest.mark.parametrize(
        ("seconds", "minutes"), [(0, 1), (29, 1), (89, 1), (90, 2), (150, 3), (2120, 35)]
    )
    def test_r28_nearest_minute_half_up_at_least_one(self, seconds, minutes):
        assert measured_minutes(seconds) == minutes


class TestStart:
    def test_requires_a_session(self, api_client, reading, today):
        assert api_client.post(URL, start_payload(reading, today), format="json").status_code == 401

    def test_start_and_replay_is_idempotent(self, auth_client, reading, today):
        data = start_payload(reading, today)
        first = auth_client.post(URL, data, format="json")
        second = auth_client.post(URL, data, format="json")
        assert (first.status_code, second.status_code) == (201, 200)
        assert first.json()["status"] == "running"
        assert StopwatchRun.objects.count() == 1

    def test_r28_one_open_run_per_user(self, auth_client, reading, walk, today):
        first = start(auth_client, reading, today)
        second = auth_client.post(URL, start_payload(walk, today), format="json")
        assert second.status_code == 409
        body = second.json()
        assert body["code"] == "stopwatch_already_running"
        assert body["existing_id"] == first["id"]

    def test_r28_only_free_habits_measured_in_minutes(self, auth_client, user, today):
        water = make_habit(user, today, unit="milliliters", minimum=1500, target=2000)
        response = auth_client.post(URL, start_payload(water, today), format="json")
        assert response.status_code == 422
        assert response.json()["code"] == "stopwatch_not_allowed"

    def test_calendar_habits_use_focus_sessions(self, auth_client, user, today):
        linked = make_habit(user, today, unit="minutes", minimum=30, link_type="calendar")
        response = auth_client.post(URL, start_payload(linked, today), format="json")
        assert response.json()["code"] == "stopwatch_not_allowed"

    def test_archived_habit_is_refused(self, auth_client, reading, today):
        archive_habit(reading)
        response = auth_client.post(URL, start_payload(reading, today), format="json")
        assert response.status_code == 422 and response.json()["code"] == "habit_archived"

    def test_a_logged_day_of_a_habit_that_is_not_repeatable_is_refused(
        self, auth_client, user, reading, today
    ):
        HabitLog.objects.create(
            user=user,
            habit=reading,
            local_date=today,
            value=10,
            source=LogSource.MANUAL,
            client_created_at=datetime.now(UTC),
            updated_at=datetime.now(UTC),
        )
        response = auth_client.post(URL, start_payload(reading, today), format="json")
        assert response.status_code == 409 and response.json()["code"] == "day_already_logged"

    @pytest.mark.parametrize("offset", [1, -10])
    def test_start_day_between_the_habit_start_and_today(self, auth_client, reading, today, offset):
        response = auth_client.post(
            URL, start_payload(reading, today + timedelta(days=offset)), format="json"
        )
        assert response.status_code == 400
        assert "local_date" in response.json()["errors"]

    def test_another_users_habit_answers_404(self, auth_client, other_user, today):
        theirs = make_habit(other_user, today, unit="minutes", minimum=10)
        assert auth_client.post(URL, start_payload(theirs, today), format="json").status_code == 404


class TestPauseAndCurrent:
    def test_current_is_empty_without_a_run(self, auth_client):
        assert auth_client.get(f"{URL}/current").status_code == 204

    def test_pause_resume_and_current(self, auth_client, reading, today):
        run = start(auth_client, reading, today)
        paused_at = datetime.now(UTC) - timedelta(minutes=10)
        paused = auth_client.patch(
            f"{URL}/{run['id']}",
            {"status": "paused", "paused_at": paused_at.isoformat(), "paused_seconds": 0},
            format="json",
        )
        assert paused.status_code == 200 and paused.json()["status"] == "paused"
        assert auth_client.get(f"{URL}/current").json()["id"] == run["id"]
        resumed = auth_client.patch(
            f"{URL}/{run['id']}", {"status": "running", "paused_seconds": 300}, format="json"
        ).json()
        assert (resumed["status"], resumed["paused_at"], resumed["paused_seconds"]) == (
            "running",
            None,
            300,
        )

    def test_pause_needs_its_instant(self, auth_client, reading, today):
        run = start(auth_client, reading, today)
        response = auth_client.patch(f"{URL}/{run['id']}", {"status": "paused"}, format="json")
        assert response.status_code == 400 and "paused_at" in response.json()["errors"]

    def test_pauses_cannot_exceed_the_run(self, auth_client, reading, today):
        run = start(auth_client, reading, today)
        response = auth_client.patch(
            f"{URL}/{run['id']}", {"paused_seconds": 10 * 86400}, format="json"
        )
        assert response.status_code == 400 and "paused_seconds" in response.json()["errors"]

    def test_another_users_run_answers_404(self, auth_client, other_user, today):
        theirs = make_habit(other_user, today, unit="minutes", minimum=10)
        run = StopwatchRun.objects.create(
            user=other_user,
            habit=theirs,
            local_date=today,
            started_at=datetime.now(UTC),
            status=StopwatchStatus.RUNNING,
            updated_at=datetime.now(UTC),
        )
        assert auth_client.post(f"{URL}/{run.id}/discard").status_code == 404


class TestStop:
    def test_r28_stop_logs_the_confirmed_minutes(self, auth_client, reading, today):
        run = start(auth_client, reading, today)
        data = stop_payload(run, minutes=33, note="Chapter two")
        body = auth_client.post(f"{URL}/{run['id']}/stop", data, format="json").json()
        assert (body["status"], body["measured_minutes"], body["confirmed_minutes"]) == (
            "stopped",
            35,
            33,
        )
        log = HabitLog.objects.get(id=data["log_id"])
        assert body["log"] == str(log.id)
        assert (log.value, log.source, log.local_date, log.note) == (
            33,
            "stopwatch",
            today,
            "Chapter two",
        )
        assert auth_client.get(f"{URL}/current").status_code == 204

    def test_value_is_refused_when_minutes_are_the_unit(self, auth_client, reading, today):
        run = start(auth_client, reading, today)
        response = auth_client.post(
            f"{URL}/{run['id']}/stop", stop_payload(run, value=10), format="json"
        )
        assert response.status_code == 400 and "value" in response.json()["errors"]

    def test_r25_extra_unit_minutes_fill_the_extra_value(self, auth_client, walk, today):
        run = start(auth_client, walk, today)
        response = auth_client.post(f"{URL}/{run['id']}/stop", stop_payload(run), format="json")
        assert response.status_code == 400 and "value" in response.json()["errors"]
        data = stop_payload(run, minutes=40, value=6200, moment="morning")
        assert auth_client.post(f"{URL}/{run['id']}/stop", data, format="json").status_code == 200
        log = HabitLog.objects.get(id=data["log_id"])
        assert (log.value, log.extra_value, log.moment) == (6200, 40, "morning")

    def test_r28_the_log_goes_on_the_start_day(self, auth_client, reading, today):
        yesterday = today - timedelta(days=1)
        started = datetime.now(UTC) - timedelta(hours=30)
        run = start(auth_client, reading, yesterday, started_at=started)
        data = stop_payload(run, minutes=1440, paused=0)
        data["stopped_at"] = datetime.now(UTC).isoformat()
        assert auth_client.post(f"{URL}/{run['id']}/stop", data, format="json").status_code == 200
        assert HabitLog.objects.get(id=data["log_id"]).local_date == yesterday

    def test_confirmation_is_capped_at_one_day(self, auth_client, reading, today):
        run = start(auth_client, reading, today)
        response = auth_client.post(
            f"{URL}/{run['id']}/stop", stop_payload(run, minutes=1441), format="json"
        )
        assert response.status_code == 400 and "confirmed_minutes" in response.json()["errors"]

    def test_stop_before_the_start_is_refused(self, auth_client, reading, today):
        run = start(auth_client, reading, today)
        data = stop_payload(run)
        data["stopped_at"] = (datetime.now(UTC) - timedelta(hours=2)).isoformat()
        response = auth_client.post(f"{URL}/{run['id']}/stop", data, format="json")
        assert response.status_code == 400 and "stopped_at" in response.json()["errors"]

    def test_a_closed_run_cannot_change(self, auth_client, reading, today):
        run = start(auth_client, reading, today)
        auth_client.post(f"{URL}/{run['id']}/stop", stop_payload(run), format="json")
        again = auth_client.post(f"{URL}/{run['id']}/stop", stop_payload(run), format="json")
        pause = auth_client.patch(f"{URL}/{run['id']}", {"paused_seconds": 1}, format="json")
        discard = auth_client.post(f"{URL}/{run['id']}/discard")
        codes = {r.status_code for r in (again, pause, discard)}
        assert codes == {409}
        assert again.json()["code"] == "stopwatch_closed"


class TestDiscard:
    def test_discard_logs_nothing_and_frees_the_slot(self, auth_client, reading, walk, today):
        run = start(auth_client, reading, today)
        body = auth_client.post(f"{URL}/{run['id']}/discard").json()
        assert body["status"] == "discarded" and HabitLog.objects.count() == 0
        start(auth_client, walk, today)

    def test_archiving_or_deleting_the_habit_discards_its_open_run(
        self, auth_client, reading, walk, today
    ):
        run = start(auth_client, reading, today)
        archive_habit(reading)
        assert StopwatchRun.objects.get(id=run["id"]).status == "discarded"
        second = start(auth_client, walk, today)
        delete_habit(walk)
        assert StopwatchRun.objects.get(id=second["id"]).status == "discarded"


def run_op(habit, day, run_id, stamp, **state):
    data = {
        "id": str(run_id),
        "habit": str(habit.id),
        "local_date": str(day),
        "started_at": (stamp - timedelta(minutes=30)).isoformat(),
        "paused_seconds": 0,
        "status": "running",
        "updated_at": stamp.isoformat(),
    }
    data.update(state)
    return {"entity": "stopwatch_run", "op": "upsert", "data": data}


def push(client, operations):
    return client.post(
        PUSH,
        {"device_id": "d-1", "operations": operations},
        format="json",
        HTTP_IDEMPOTENCY_KEY=uuid.uuid4().hex,
    ).json()["results"]


class TestSync:
    def test_a_run_started_and_stopped_offline(self, auth_client, reading, today):
        run_id, log_id = uuid.uuid4(), uuid.uuid4()
        t0 = datetime.now(UTC) - timedelta(minutes=5)
        stopped = {
            "status": "stopped",
            "stopped_at": t0.isoformat(),
            "confirmed_minutes": 30,
            "log_id": str(log_id),
        }
        results = push(
            auth_client,
            [
                run_op(reading, today, run_id, t0 - timedelta(minutes=1)),
                run_op(reading, today, run_id, t0, **stopped),
                run_op(reading, today, run_id, t0, **stopped),
            ],
        )
        assert [r["status"] for r in results] == ["applied", "applied", "duplicate"]
        assert results[1]["server_version"]["log"] == str(log_id)
        assert HabitLog.objects.get(id=log_id).value == 30

    def test_r28_a_second_device_cannot_open_another_run(self, auth_client, reading, walk, today):
        t0 = datetime.now(UTC) - timedelta(minutes=5)
        results = push(
            auth_client,
            [
                run_op(reading, today, uuid.uuid4(), t0),
                run_op(walk, today, uuid.uuid4(), t0),
            ],
        )
        assert [r["status"] for r in results] == ["applied", "rejected"]
        assert results[1]["code"] == "stopwatch_already_running"

    def test_a_stop_without_its_fields_is_rejected(self, auth_client, reading, today):
        t0 = datetime.now(UTC) - timedelta(minutes=5)
        results = push(auth_client, [run_op(reading, today, uuid.uuid4(), t0, status="stopped")])
        assert results[0]["status"] == "rejected"
        assert set(results[0]["errors"]) == {"stopped_at", "confirmed_minutes", "log_id"}

    def test_a_pushed_delete_discards_and_older_writes_conflict(self, auth_client, reading, today):
        run_id = uuid.uuid4()
        t0 = datetime.now(UTC) - timedelta(minutes=5)
        delete = {
            "entity": "stopwatch_run",
            "op": "delete",
            "data": {"id": str(run_id), "updated_at": (t0 + timedelta(minutes=1)).isoformat()},
        }
        results = push(
            auth_client,
            [
                run_op(reading, today, run_id, t0),
                delete,
                run_op(reading, today, run_id, t0 - timedelta(minutes=2), status="paused"),
            ],
        )
        assert [r["status"] for r in results] == ["applied", "applied", "conflict"]
        assert StopwatchRun.objects.get(id=run_id).status == "discarded"

    def test_runs_are_pulled(self, auth_client, reading, today):
        run = start(auth_client, reading, today)
        changes = auth_client.get("/api/v1/sync/pull").json()["changes"]
        assert [c["id"] for c in changes if c["entity"] == "stopwatch_run"] == [run["id"]]


class TestLeavingCosts:
    """R18: leaving an open run without saving costs coins after its first minute."""

    @pytest.fixture(autouse=True)
    def _coins(self, user):
        user.coin_balance = 100
        user.save()

    @staticmethod
    def balance(user):
        user.refresh_from_db()
        return user.coin_balance

    @staticmethod
    def charges(user):
        """Only these: an evaluation in between may also settle past days."""
        return [t.amount for t in CoinTransaction.objects.filter(user=user, reason="focus_left")]

    def test_a_discard_charges_once_and_names_the_habit(self, auth_client, user, reading, today):
        run = start(auth_client, reading, today)
        assert auth_client.post(f"{URL}/{run['id']}/discard").status_code == 200
        assert auth_client.post(f"{URL}/{run['id']}/discard").status_code == 409
        assert self.charges(user) == [-2] and self.balance(user) == 98
        assert HabitLog.objects.count() == 0
        rows = auth_client.get("/api/v1/wallet/transactions", {"kind": "habits"}).json()["results"]
        assert [(r["reason"], r["amount"], r["habit"]) for r in rows] == [
            ("focus_left", -2, str(reading.id))
        ]

    def test_the_amount_is_a_setting(self, auth_client, settings, user, reading, today):
        settings.FOCUS_LEAVE_COINS = 3
        run = start(auth_client, reading, today)
        auth_client.post(f"{URL}/{run['id']}/discard")
        assert self.charges(user) == [-3]
        assert auth_client.get("/api/v1/wallet").json()["focus_leave_coins"] == 3

    @pytest.mark.parametrize(("held", "left"), [(1, 0), (0, 0)])
    def test_never_below_zero(self, auth_client, user, reading, today, held, left):
        user.coin_balance = held
        user.save()
        run = start(auth_client, reading, today)
        assert auth_client.post(f"{URL}/{run['id']}/discard").status_code == 200
        assert self.balance(user) == left
        assert CoinTransaction.objects.filter(user=user).count() == held

    def test_the_first_minute_is_free(self, auth_client, user, reading, today):
        run = start(
            auth_client, reading, today, started_at=datetime.now(UTC) - timedelta(seconds=20)
        )
        assert auth_client.post(f"{URL}/{run['id']}/discard").status_code == 200
        assert self.charges(user) == []

    @pytest.mark.parametrize(("seconds", "coins"), [(59, []), (60, [-2])])
    def test_a_late_push_is_measured_at_the_device_instant(
        self, auth_client, user, reading, today, seconds, coins
    ):
        """Wall clock: the pause does not stop the minute."""
        started = datetime.now(UTC) - timedelta(minutes=40)
        op = run_op(
            reading,
            today,
            uuid.uuid4(),
            started + timedelta(seconds=seconds),
            started_at=started.isoformat(),
            paused_seconds=40,
            status="discarded",
        )
        first = push(auth_client, [op])[0]
        again = push(auth_client, [op])[0]
        assert (first["status"], again["status"]) == ("applied", "duplicate")
        assert self.charges(user) == coins

    def test_a_pushed_delete_charges_once(self, auth_client, user, reading, today):
        run_id, t0 = uuid.uuid4(), datetime.now(UTC) - timedelta(minutes=5)
        delete = {
            "entity": "stopwatch_run",
            "op": "delete",
            "data": {"id": str(run_id), "updated_at": (t0 + timedelta(minutes=1)).isoformat()},
        }
        later = run_op(reading, today, run_id, t0 + timedelta(minutes=2), status="discarded")
        push(auth_client, [run_op(reading, today, run_id, t0), delete, later])
        assert self.charges(user) == [-2]

    def test_archiving_deleting_and_saving_are_free(self, auth_client, user, reading, walk, today):
        saved = start(auth_client, walk, today)
        data = stop_payload(saved, value=6200, moment="morning")
        assert auth_client.post(f"{URL}/{saved['id']}/stop", data, format="json").status_code == 200
        start(auth_client, reading, today)
        archive_habit(reading)
        start(auth_client, walk, today)
        delete_habit(walk)
        assert StopwatchRun.objects.filter(status="discarded").count() == 2
        assert self.charges(user) == []

    def test_another_users_run_charges_nobody(self, auth_client, user, other_user, today):
        theirs = make_habit(other_user, today, unit="minutes", minimum=10)
        run = StopwatchRun.objects.create(
            user=other_user,
            habit=theirs,
            local_date=today,
            started_at=datetime.now(UTC) - timedelta(minutes=5),
            status=StopwatchStatus.RUNNING,
            updated_at=datetime.now(UTC) - timedelta(minutes=5),
        )
        assert auth_client.post(f"{URL}/{run.id}/discard").status_code == 404
        assert CoinTransaction.objects.count() == 0


class TestTimedFilterAndExport:
    def test_timed_filter_lists_the_stopwatch_habits(self, auth_client, user, reading, walk, today):
        make_habit(user, today, unit="milliliters", minimum=1500)
        timed = auth_client.get("/api/v1/habits?timed=true").json()["results"]
        others = auth_client.get("/api/v1/habits?timed=false").json()["results"]
        assert {h["id"] for h in timed} == {str(reading.id), str(walk.id)}
        assert len(others) == 1

    def test_export_has_the_users_runs_only(self, auth_client, user, other_user, reading, today):
        run = start(auth_client, reading, today)
        theirs = make_habit(other_user, today, unit="minutes", minimum=10)
        StopwatchRun.objects.create(
            user=other_user,
            habit=theirs,
            local_date=today,
            started_at=datetime.now(UTC),
            status=StopwatchStatus.RUNNING,
            updated_at=datetime.now(UTC),
        )
        rows = export_stopwatch_runs(user)
        assert [r["id"] for r in rows] == [run["id"]]
