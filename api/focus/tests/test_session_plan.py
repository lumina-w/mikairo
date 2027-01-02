"""Flow 16: the plan of a focus session, edited through sync push."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest

from core import registry
from core.time import local_date_of
from focus.models import BacklogItem, FocusSession, SessionPlanItem
from focus.services import plans
from focus.services.sessions import export_sessions, session_values, sessions_between
from gamification.models import CoinTransaction
from habits.models import Habit
from habits.services.habits import archive_habit
from integrations.models import (
    CalendarConnection,
    CalendarEventInstance,
    CalendarEventSeries,
    CalendarSource,
)
from tracking.selectors.views import day_view
from tracking.services.sync import pull
from tracking.tests.helpers import make_habit

pytestmark = pytest.mark.django_db
PUSH = "/api/v1/sync/push"
SESSIONS = "/api/v1/focus/sessions"
CONFIG = {"work_minutes": 25, "break_minutes": 5, "long_break_minutes": None, "cycles": 4}


@pytest.fixture
def habit(user):
    connection = CalendarConnection.objects.create(user=user, access_token="x")
    source = CalendarSource.objects.create(
        user=user, connection=connection, external_id="c", name="Work", included=True
    )
    series = CalendarEventSeries.objects.create(
        user=user, source=source, external_id="s", title="Focus"
    )
    habit = make_habit(
        user, datetime.now(UTC).date() - timedelta(days=3), unit="minutes", minimum=60
    )
    Habit.objects.filter(id=habit.id).update(link_type="calendar", calendar_series_id=series.id)
    habit.refresh_from_db()
    now = datetime.now(UTC)
    CalendarEventInstance.objects.create(
        user=user,
        series=series,
        external_id="i",
        start_at=now - timedelta(hours=3),
        end_at=now + timedelta(hours=1),
    )
    return habit


def push(client, *operations):
    response = client.post(
        PUSH,
        {"device_id": "d-1", "operations": list(operations)},
        format="json",
        HTTP_IDEMPOTENCY_KEY=uuid.uuid4().hex,
    )
    assert response.status_code == 200, response.json()
    return response.json()["results"]


def session_op(habit, started, **over):
    data = {
        "id": str(uuid.uuid4()),
        "habit": str(habit.id),
        "config": CONFIG,
        "started_at": started.isoformat(),
        "ended_at": None,
        "focused_seconds": 0,
        "cycles_completed": 0,
        "status": "in_progress",
        "updated_at": started.isoformat(),
    }
    data.update(over)
    return {"entity": "focus_session", "op": "upsert", "data": data}


def row_op(session_id, item_id, at, op="upsert", row_id=None, **over):
    data = {
        "id": row_id or str(uuid.uuid4()),
        "session": session_id,
        "item": item_id,
        "sort_order": 0,
        "moved": False,
        "done": False,
        "updated_at": at.isoformat(),
    }
    data.update(over)
    if op == "delete":
        data = {"id": data["id"], "updated_at": data["updated_at"]}
    return {"entity": "session_plan_item", "op": op, "data": data}


def items(client, habit, *titles):
    body = None
    for title in titles:
        response = client.post(
            f"/api/v1/habits/{habit.id}/backlog/items", {"title": title}, format="json"
        )
        assert response.status_code == 201, response.json()
        body = response.json()
    return [i["id"] for i in body["items"]] if body else []


def started_session(client, habit, minutes_ago=30):
    started = datetime.now(UTC) - timedelta(minutes=minutes_ago)
    op = session_op(habit, started)
    assert push(client, op)[0]["status"] == "applied"
    return op["data"]["id"], started


class TestPlan:
    def test_pick_reorder_tick_and_untick(self, auth_client, habit):
        a, b = items(auth_client, habit, "Uno", "Dos")
        session, started = started_session(auth_client, habit)
        at = started + timedelta(minutes=1)
        row_a, row_b = str(uuid.uuid4()), str(uuid.uuid4())
        results = push(
            auth_client,
            row_op(session, a, at, row_id=row_a, sort_order=1),
            row_op(session, b, at, row_id=row_b, sort_order=0),
        )
        assert [r["status"] for r in results] == ["applied", "applied"]
        assert results[0]["server_version"]["title"] == "Uno"
        plan = auth_client.get(f"/api/v1/focus/sessions/{session}/plan").json()
        assert [r["title"] for r in plan] == ["Dos", "Uno"]
        tick = row_op(session, a, at + timedelta(minutes=5), row_id=row_a, sort_order=1, done=True)
        assert push(auth_client, tick)[0]["status"] == "applied"
        item = BacklogItem.objects.get(id=a)
        assert item.done_at is not None and str(item.done_session_id) == session
        stored = FocusSession.objects.get(id=session)
        assert (stored.planned_items, stored.done_items, float(stored.plan_progress_pct)) == (
            2,
            1,
            50.0,
        )
        untick = row_op(session, a, at + timedelta(minutes=6), row_id=row_a, sort_order=1)
        push(auth_client, untick)
        assert BacklogItem.objects.get(id=a).done_at is None
        assert FocusSession.objects.get(id=session).plan_progress_pct == 0

    def test_an_empty_plan_has_no_progress(self, auth_client, habit):
        session, started = started_session(auth_client, habit)
        stored = FocusSession.objects.get(id=session)
        assert (stored.planned_items, stored.plan_progress_pct) == (0, None)
        (a,) = items(auth_client, habit, "Uno")
        row = row_op(session, a, started + timedelta(minutes=1))
        push(auth_client, row)
        removed = row_op(session, a, started + timedelta(minutes=2), "delete", row["data"]["id"])
        assert push(auth_client, removed)[0]["status"] == "applied"
        assert FocusSession.objects.get(id=session).plan_progress_pct is None

    def test_unticking_keeps_what_the_backlog_marked(self, auth_client, habit):
        (a,) = items(auth_client, habit, "Uno")
        session, started = started_session(auth_client, habit)
        row = str(uuid.uuid4())
        push(auth_client, row_op(session, a, started + timedelta(minutes=1), row_id=row))
        auth_client.patch(f"/api/v1/backlog-items/{a}", {"done": True}, format="json")
        at = started + timedelta(minutes=2)
        push(auth_client, row_op(session, a, at, row_id=row, done=True))
        push(auth_client, row_op(session, a, at + timedelta(minutes=1), row_id=row))
        item = BacklogItem.objects.get(id=a)
        assert item.done_at is not None and item.done_session_id is None

    def test_invalid_rows_are_rejected(self, auth_client, user, habit, monkeypatch):
        a, done, gone = items(auth_client, habit, "Uno", "Hecho", "Borrado")
        auth_client.patch(f"/api/v1/backlog-items/{done}", {"done": True}, format="json")
        auth_client.delete(f"/api/v1/backlog-items/{gone}")
        other = make_habit(user, datetime.now(UTC).date())
        Habit.objects.filter(id=other.id).update(link_type="calendar")
        (foreign,) = items(auth_client, other, "Ajeno")
        session, started = started_session(auth_client, habit)
        at = started + timedelta(minutes=1)
        push(auth_client, row_op(session, a, at))
        results = push(
            auth_client,
            row_op(session, a, at),
            row_op(session, done, at),
            row_op(session, gone, at),
            row_op(session, foreign, at),
            row_op(str(uuid.uuid4()), a, at),
        )
        assert [r["status"] for r in results] == ["rejected"] * 5
        assert [r["code"] for r in results] == ["validation_error"] * 4 + ["not_found"]
        assert all("item" in r["errors"] for r in results[:4])
        monkeypatch.setattr(plans, "MAX_PLAN_ITEMS", 1)
        (b,) = items(auth_client, habit, "Dos")[-1:]
        full = push(auth_client, row_op(session, b, at))[0]
        assert (full["status"], full["code"]) == ("rejected", "plan_limit_reached")

    def test_after_the_session_ends_only_ticks(self, auth_client, habit):
        a, b = items(auth_client, habit, "Uno", "Dos")
        session, started = started_session(auth_client, habit)
        row = str(uuid.uuid4())
        push(auth_client, row_op(session, a, started + timedelta(minutes=1), row_id=row))
        ended = started + timedelta(minutes=20)
        closed = session_op(
            habit,
            started,
            id=session,
            status="interrupted",
            ended_at=ended.isoformat(),
            focused_seconds=600,
            updated_at=ended.isoformat(),
        )
        assert push(auth_client, closed)[0]["status"] == "applied"
        late = ended + timedelta(minutes=1)
        results = push(
            auth_client,
            row_op(session, b, late),
            row_op(session, a, late, row_id=row, sort_order=3),
            row_op(session, a, late + timedelta(seconds=1), row_id=row, done=True),
        )
        assert [r["status"] for r in results] == ["rejected", "rejected", "applied"]
        assert "session" in results[0]["errors"] and "sort_order" in results[1]["errors"]
        assert BacklogItem.objects.get(id=a).done_at is not None

    def test_moved_rows_of_the_next_session(self, auth_client, habit):
        a, b = items(auth_client, habit, "Uno", "Dos")
        first, started = started_session(auth_client, habit, minutes_ago=60)
        at = started + timedelta(minutes=1)
        push(auth_client, row_op(first, a, at), row_op(first, b, at, sort_order=1))
        ended = started + timedelta(minutes=10)
        push(
            auth_client,
            session_op(
                habit,
                started,
                id=first,
                status="completed",
                ended_at=ended.isoformat(),
                updated_at=ended.isoformat(),
            ),
        )
        auth_client.patch(f"/api/v1/backlog-items/{b}", {"done": True}, format="json")
        second, again = started_session(auth_client, habit, minutes_ago=20)
        at = again + timedelta(minutes=1)
        results = push(
            auth_client,
            row_op(second, a, at, moved=True),
            row_op(second, b, at, moved=True, sort_order=1),
        )
        assert [r["status"] for r in results] == ["applied", "rejected"]
        assert results[0]["server_version"]["moved"] is True

    def test_offline_replay_of_a_session_and_its_plan(self, auth_client, habit):
        (a,) = items(auth_client, habit, "Uno")
        started = datetime.now(UTC) - timedelta(minutes=30)
        session = session_op(habit, started)
        row = row_op(session["data"]["id"], a, started + timedelta(minutes=1), done=True)
        batch = [session, row]
        assert [r["status"] for r in push(auth_client, *batch)] == ["applied", "applied"]
        assert [r["status"] for r in push(auth_client, *batch)] == ["duplicate", "duplicate"]
        assert SessionPlanItem.objects.count() == 1

    def test_a_new_item_during_a_session_joins_its_plan(self, auth_client, habit):
        session, _started = started_session(auth_client, habit)
        url = f"/api/v1/habits/{habit.id}/backlog/items"
        response = auth_client.post(url, {"title": "Nuevo", "session": session}, format="json")
        assert response.status_code == 201
        plan = auth_client.get(f"/api/v1/focus/sessions/{session}/plan").json()
        assert [r["title"] for r in plan] == ["Nuevo"]
        wrong = auth_client.post(
            url, {"title": "Otro", "session": str(uuid.uuid4())}, format="json"
        )
        assert wrong.status_code == 400 and "session" in wrong.json()["errors"]
        assert BacklogItem.objects.filter(title="Otro").count() == 0

    def test_deleting_a_session_drops_its_plan(self, auth_client, user, habit):
        (a,) = items(auth_client, habit, "Uno")
        session, started = started_session(auth_client, habit)
        row = row_op(session, a, started + timedelta(minutes=1), done=True)
        push(auth_client, row)
        snapshot = pull(user, None, 500)
        assert "session_plan_item" in {c["entity"] for c in snapshot["changes"]}
        assert auth_client.delete(f"/api/v1/focus/sessions/{session}").status_code == 204
        changes = pull(user, snapshot["next_cursor"], 500)["changes"]
        deletes = {(c["entity"], str(c["id"])) for c in changes if c["op"] == "delete"}
        assert ("session_plan_item", row["data"]["id"]) in deletes
        assert BacklogItem.objects.get(id=a).done_at is not None

    def test_scoping_and_export(self, auth_client, api_client, other_user, user, habit):
        (a,) = items(auth_client, habit, "Uno")
        session, started = started_session(auth_client, habit)
        row = row_op(session, a, started + timedelta(minutes=1))
        push(auth_client, row)
        assert registry.exporters()["session_plan_items"](user)[0]["title"] == "Uno"
        api_client.force_login(other_user)
        assert api_client.get(f"/api/v1/focus/sessions/{session}/plan").status_code == 404
        theirs = push(
            api_client,
            row_op(session, a, started + timedelta(minutes=2), row_id=row["data"]["id"], done=True),
        )[0]
        assert (theirs["status"], theirs["code"]) == ("rejected", "not_found")
        assert BacklogItem.objects.get(id=a).done_at is None


def balance(user):
    user.refresh_from_db()
    return user.coin_balance


def charges(user):
    """Only these: an evaluation in between may also settle past days."""
    return [t.amount for t in CoinTransaction.objects.filter(user=user, reason="focus_left")]


def leave(client, session_id, at):
    return client.patch(
        f"{SESSIONS}/{session_id}",
        {"status": "abandoned", "ended_at": at.isoformat()},
        format="json",
    )


def left_op(habit, started, left_at, **over):
    state = {
        "status": "abandoned",
        "ended_at": left_at.isoformat(),
        "updated_at": left_at.isoformat(),
    }
    return session_op(habit, started, **{**state, **over})


class TestLeaving:
    """Leaving a session without saving (decision 8, R16, R18)."""

    @pytest.fixture(autouse=True)
    def _coins(self, user):
        user.coin_balance = 100
        user.save()

    def test_leaving_keeps_no_time_and_charges_once(self, auth_client, user, habit):
        session, started = started_session(auth_client, habit)
        at = started + timedelta(minutes=20)
        body = leave(auth_client, session, at).json()
        assert (body["status"], body["focused_seconds"], body["cycles_completed"]) == (
            "abandoned",
            0,
            0,
        )
        assert leave(auth_client, session, at).status_code == 200
        assert charges(user) == [-2] and balance(user) == 98
        rows = auth_client.get("/api/v1/wallet/transactions", {"kind": "habits"}).json()["results"]
        assert [(r["reason"], r["amount"], r["habit"]) for r in rows] == [
            ("focus_left", -2, str(habit.id))
        ]

    def test_it_needs_the_instant_it_was_left(self, auth_client, user, habit):
        session, started = started_session(auth_client, habit)
        missing = auth_client.patch(f"{SESSIONS}/{session}", {"status": "abandoned"}, format="json")
        before = leave(auth_client, session, started - timedelta(seconds=1))
        for response in (missing, before):
            assert response.status_code == 400 and "ended_at" in response.json()["errors"]
        assert charges(user) == []

    @pytest.mark.parametrize(("seconds", "coins"), [(59, []), (60, [-2])])
    def test_the_first_minute_is_free(self, auth_client, user, habit, seconds, coins):
        session, started = started_session(auth_client, habit)
        assert leave(auth_client, session, started + timedelta(seconds=seconds)).status_code == 200
        assert charges(user) == coins

    @pytest.mark.parametrize(("seconds", "coins"), [(59, []), (60, [-2])])
    def test_started_and_left_offline_arrives_late_once(
        self, auth_client, user, habit, seconds, coins
    ):
        started = datetime.now(UTC) - timedelta(hours=2)
        op = left_op(habit, started, started + timedelta(seconds=seconds), focused_seconds=30)
        assert push(auth_client, op)[0]["status"] == "applied"
        assert push(auth_client, op)[0]["status"] == "duplicate"
        later = (started + timedelta(hours=1)).isoformat()
        push(auth_client, {**op, "data": {**op["data"], "updated_at": later}})
        assert FocusSession.objects.get(id=op["data"]["id"]).focused_seconds == 0
        assert charges(user) == coins

    def test_a_pushed_leave_closes_the_running_session(self, auth_client, user, habit):
        session, started = started_session(auth_client, habit)
        at = started + timedelta(minutes=10)
        result = push(auth_client, left_op(habit, started, at, id=session))[0]
        assert result["status"] == "applied"
        assert result["server_version"]["status"] == "abandoned"
        assert leave(auth_client, session, at).status_code == 200  # the direct retry
        assert charges(user) == [-2]
        assert push(auth_client, session_op(habit, datetime.now(UTC)))[0]["status"] == "applied"

    @pytest.mark.parametrize(("held", "movements"), [(1, 1), (0, 0)])
    def test_never_below_zero(self, auth_client, user, habit, held, movements):
        user.coin_balance = held
        user.save()
        session, started = started_session(auth_client, habit)
        leave(auth_client, session, started + timedelta(minutes=5))
        assert balance(user) == 0
        assert CoinTransaction.objects.filter(user=user).count() == movements

    def test_a_closed_session_cannot_be_left_nor_a_left_one_saved(self, auth_client, user, habit):
        started = datetime.now(UTC) - timedelta(minutes=40)
        at = started + timedelta(minutes=20)
        done = {"status": "completed", "ended_at": at.isoformat(), "focused_seconds": 600}
        saved = session_op(habit, started, **done, updated_at=at.isoformat())
        push(auth_client, saved)
        refused = leave(auth_client, saved["data"]["id"], at)
        assert refused.status_code == 400 and "status" in refused.json()["errors"]
        left = left_op(habit, started, at)
        push(auth_client, left)
        assert charges(user) == [-2]
        path = f"{SESSIONS}/{left['data']['id']}"
        assert auth_client.patch(path, done, format="json").status_code == 400
        newer = {**left["data"], **done, "updated_at": datetime.now(UTC).isoformat()}
        result = push(auth_client, {"entity": "focus_session", "op": "upsert", "data": newer})[0]
        assert result["status"] == "rejected" and "status" in result["errors"]

    def test_deleting_is_free_only_once_closed(self, auth_client, user, habit):
        started = datetime.now(UTC) - timedelta(minutes=40)
        at = started + timedelta(minutes=20)
        saved = session_op(
            habit,
            started,
            status="interrupted",
            ended_at=at.isoformat(),
            focused_seconds=600,
            updated_at=at.isoformat(),
        )
        push(auth_client, saved)
        assert auth_client.delete(f"{SESSIONS}/{saved['data']['id']}").status_code == 204
        assert charges(user) == []
        running, _started = started_session(auth_client, habit)
        assert auth_client.delete(f"{SESSIONS}/{running}").status_code == 204
        assert charges(user) == [-2]

    def test_an_archived_habit_is_free(self, auth_client, user, habit):
        session, started = started_session(auth_client, habit)
        archive_habit(habit)
        assert leave(auth_client, session, started + timedelta(minutes=20)).status_code == 200
        assert charges(user) == []

    def test_ticked_items_stay_done(self, auth_client, habit):
        (item,) = items(auth_client, habit, "Uno")
        session, started = started_session(auth_client, habit)
        push(auth_client, row_op(session, item, started + timedelta(minutes=1), done=True))
        leave(auth_client, session, started + timedelta(minutes=20))
        assert BacklogItem.objects.get(id=item).done_at is not None
        plan = auth_client.get(f"{SESSIONS}/{session}/plan").json()
        assert [row["done"] for row in plan] == [True]

    def test_it_is_in_no_total_or_list(self, auth_client, user, habit):
        session, started = started_session(auth_client, habit)
        leave(auth_client, session, started + timedelta(minutes=20))
        day = local_date_of(user, started)
        first, last = day - timedelta(days=1), day + timedelta(days=1)
        assert sessions_between(user, [habit], first, last) == []  # what the reports read
        assert sum(session_values(habit, first, last).values()) == 0
        line = next(h for h in day_view(user, day)["habits"] if h["habit"]["id"] == habit.id)
        assert line["sessions"] == []
        assert auth_client.get(SESSIONS).json()["results"] == []
        asked = auth_client.get(SESSIONS, {"status": "abandoned"}).json()["results"]
        assert [s["id"] for s in asked] == [session]
        assert [row["status"] for row in export_sessions(user)] == ["abandoned"]

    def test_another_users_session_is_not_found(self, auth_client, user, other_user):
        now = datetime.now(UTC)
        theirs = FocusSession.objects.create(
            id=uuid.uuid4(),
            user=other_user,
            habit=make_habit(other_user, now.date(), unit="minutes", minimum=10),
            config={},
            started_at=now - timedelta(minutes=5),
            status="in_progress",
            source="timer",
            updated_at=now - timedelta(minutes=5),
        )
        assert leave(auth_client, theirs.id, now).status_code == 404
        theirs.refresh_from_db()
        assert theirs.status == "in_progress" and CoinTransaction.objects.count() == 0
