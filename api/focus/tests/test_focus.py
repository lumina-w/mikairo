"""Focus presets and sessions (R15, R16, R17)."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest

from categories.models import Label
from focus.models import FocusPreset, FocusSession
from focus.services.sessions import split_by_local_date
from habits.models import Habit
from integrations.models import (
    CalendarConnection,
    CalendarEventInstance,
    CalendarEventSeries,
    CalendarSource,
)
from tracking.models import PeriodResult
from tracking.services.evaluation import evaluate_habit
from tracking.tests.helpers import make_habit

pytestmark = pytest.mark.django_db
SESSIONS = "/api/v1/focus/sessions"
CONFIG = {"work_minutes": 25, "break_minutes": 5, "long_break_minutes": None, "cycles": 4}


@pytest.fixture
def linked(user):
    connection = CalendarConnection.objects.create(user=user, access_token="x")
    source = CalendarSource.objects.create(
        user=user, connection=connection, external_id="c", name="Work", included=True
    )
    series = CalendarEventSeries.objects.create(
        user=user, source=source, external_id="s", title="Focus"
    )
    habit = make_habit(
        user, datetime.now(UTC).date() - timedelta(days=3), unit="minutes", minimum=120
    )
    Habit.objects.filter(id=habit.id).update(link_type="calendar", calendar_series_id=series.id)
    habit.refresh_from_db()
    return habit, series


def start(client, habit, **extra):
    now = datetime.now(UTC)
    data = {
        "id": str(uuid.uuid4()),
        "habit": str(habit.id),
        "config": CONFIG,
        "started_at": now.isoformat(),
        "updated_at": now.isoformat(),
    }
    data.update(extra)
    return client.post(SESSIONS, data, format="json")


class TestPresets:
    def test_defaults_exist_and_are_read_only(self, auth_client):
        listing = auth_client.get("/api/v1/focus/presets").json()
        defaults = [p for p in listing["results"] if p["is_default"]]
        assert {p["name"] for p in defaults} == {"25/5", "50/10"}
        preset_id = defaults[0]["id"]
        assert (
            auth_client.patch(f"/api/v1/focus/presets/{preset_id}", {"cycles": 1}).status_code
            == 403
        )
        assert (
            auth_client.delete(f"/api/v1/focus/presets/{preset_id}").json()["code"]
            == "preset_not_editable"
        )

    def test_custom_presets_crud_and_isolation(self, auth_client, other_user):
        created = auth_client.post(
            "/api/v1/focus/presets",
            {"name": "Deep 90", "work_minutes": 90, "break_minutes": 15, "cycles": 1},
        )
        assert created.status_code == 201 and created.json()["is_default"] is False
        pid = created.json()["id"]
        assert (
            auth_client.patch(f"/api/v1/focus/presets/{pid}", {"break_minutes": 10}).json()[
                "break_minutes"
            ]
            == 10
        )
        theirs = FocusPreset.objects.create(
            user=other_user, name="x", work_minutes=1, break_minutes=0, cycles=1
        )
        assert (
            auth_client.patch(f"/api/v1/focus/presets/{theirs.id}", {"cycles": 2}).status_code
            == 404
        )
        assert auth_client.delete(f"/api/v1/focus/presets/{pid}").status_code == 204


class TestPreconditions:
    def test_free_habit_is_refused(self, auth_client, user):
        habit = make_habit(user, datetime.now(UTC).date(), unit="minutes", minimum=60)
        assert start(auth_client, habit).json()["code"] == "focus_habit_not_linked"

    def test_non_time_unit_is_refused(self, auth_client, linked):
        habit, _series = linked
        Habit.objects.filter(id=habit.id).update(unit="milliliters")
        assert start(auth_client, habit).json()["code"] == "focus_unit_not_time"

    def test_needs_an_active_connection(self, auth_client, user, linked):
        habit, _series = linked
        CalendarConnection.objects.filter(user=user).update(status="error")
        assert start(auth_client, habit).json()["code"] == "focus_calendar_not_connected"

    def test_broken_link_is_refused(self, auth_client, linked):
        habit, _series = linked
        Habit.objects.filter(id=habit.id).update(calendar_link_broken=True)
        assert start(auth_client, habit).json()["code"] == "focus_calendar_link_broken"


def block(user, series, start_at, end_at, external_id="i"):
    return CalendarEventInstance.objects.create(
        user=user, series=series, external_id=external_id, start_at=start_at, end_at=end_at
    )


class TestSessions:
    def test_start_attaches_the_block_and_is_idempotent(self, auth_client, user, linked):
        habit, series = linked
        now = datetime.now(UTC)
        current = block(user, series, now - timedelta(minutes=10), now + timedelta(hours=1))
        response = start(auth_client, habit)
        assert response.status_code == 201
        body = response.json()
        assert body["session"]["status"] == "in_progress"
        assert body["session"]["event_instance"] == str(current.id)
        assert body["session"]["source"] == "timer"
        assert body["suggested_event_instance"] is None
        replay = start(auth_client, habit, id=body["session"]["id"])
        assert replay.status_code == 200
        found = auth_client.get("/api/v1/focus/current-block", {"habit": str(habit.id)}).json()
        assert found["instance"]["id"] == str(current.id)

    def test_the_block_window(self, auth_client, user, linked):
        habit, series = linked
        now = datetime.now(UTC)
        soon = block(user, series, now + timedelta(minutes=4), now + timedelta(hours=1))
        later = block(user, series, now + timedelta(hours=3), now + timedelta(hours=4), "j")
        early = start(auth_client, habit, started_at=(now - timedelta(minutes=2)).isoformat())
        assert early.status_code == 422
        assert early.json()["code"] == "focus_no_block"
        assert early.json()["next_block_start"] == soon.start_at.isoformat()
        response = start(auth_client, habit)
        assert response.json()["session"]["event_instance"] == str(soon.id)
        FocusSession.objects.all().delete()
        named = start(auth_client, habit, event_instance=str(later.id))
        assert named.json()["code"] == "focus_no_block"
        after = start(auth_client, habit, started_at=(now + timedelta(hours=5)).isoformat())
        assert (after.json()["code"], after.json()["next_block_start"]) == ("focus_no_block", None)

    def test_r15_only_the_first_of_two_overlapping_blocks_starts(self, auth_client, user, linked):
        habit, series = linked
        now = datetime.now(UTC)
        other_series = CalendarEventSeries.objects.create(
            user=user, source=series.source, external_id="other", title="Yoga"
        )
        other = make_habit(
            user,
            now.date(),
            title="Yoga at home",
            unit="minutes",
            minimum=30,
        )
        Habit.objects.filter(id=other.id).update(
            link_type="calendar", calendar_series_id=other_series.id
        )
        first = block(user, series, now - timedelta(minutes=20), now + timedelta(minutes=30))
        second = block(
            user, other_series, now - timedelta(minutes=5), now + timedelta(hours=1), "k"
        )
        for extra in ({}, {"event_instance": str(second.id)}):
            refused = start(auth_client, other, **extra)
            assert refused.status_code == 422
            assert refused.json()["code"] == "focus_block_overlaps"
            assert refused.json()["overlaps_with"] == series.title
        found = auth_client.get("/api/v1/focus/current-block", {"habit": str(other.id)}).json()
        assert (found["instance"], found["overlaps_with"]) == (None, series.title)
        assert start(auth_client, habit).json()["session"]["event_instance"] == str(first.id)
        FocusSession.objects.all().delete()
        # Once one is moved, or its habit is archived, the other is free.
        Habit.objects.filter(id=habit.id).update(status="archived")
        assert start(auth_client, other).status_code == 201

    def test_manual_sessions_are_refused(self, auth_client, user, linked):
        habit, series = linked
        now = datetime.now(UTC)
        block(user, series, now - timedelta(minutes=10), now + timedelta(hours=1))
        manual = start(
            auth_client,
            habit,
            source="manual",
            ended_at=now.isoformat(),
            focused_seconds=60,
        )
        assert manual.status_code == 400 and "source" in manual.json()["errors"]
        assert start(auth_client, habit, source="timer").status_code == 201

    def test_only_one_running_session(self, auth_client, user, linked):
        habit, series = linked
        now = datetime.now(UTC)
        block(user, series, now - timedelta(minutes=10), now + timedelta(hours=1))
        start(auth_client, habit)
        second = start(auth_client, habit)
        assert second.status_code == 409 and second.json()["code"] == "focus_session_running"

    def test_close_counts_focused_time_and_past_manual_sessions(self, auth_client, user, linked):
        habit, series = linked
        started = datetime.now(UTC) - timedelta(hours=2)
        block(
            user, series, started - timedelta(minutes=5), started + timedelta(hours=1, minutes=30)
        )
        session = start(auth_client, habit, started_at=started.isoformat()).json()["session"]
        closed = auth_client.patch(
            f"{SESSIONS}/{session['id']}",
            {
                "status": "completed",
                "ended_at": (started + timedelta(minutes=80)).isoformat(),
                "focused_seconds": 75 * 60,
                "cycles_completed": 3,
            },
            format="json",
        )
        assert closed.status_code == 200 and closed.json()["status"] == "completed"
        FocusSession.objects.create(  # recorded by hand before flow 16: it still counts
            user=user,
            habit=habit,
            config=CONFIG,
            started_at=started - timedelta(hours=3),
            ended_at=started - timedelta(hours=1),
            focused_seconds=75 * 60,
            status="completed",
            source="manual",
            updated_at=started,
        )
        from focus.services.sessions import session_values

        today = datetime.now(UTC).date()
        values = session_values(habit, today - timedelta(days=1), today)
        assert sum(values.values()) == 150

    def test_focused_time_stops_at_the_block_end(self, auth_client, user, linked):
        habit, series = linked
        now = datetime.now(UTC)
        started = now - timedelta(minutes=40)
        block(user, series, started + timedelta(minutes=3), now - timedelta(minutes=10))
        session = start(auth_client, habit, started_at=started.isoformat()).json()["session"]
        path = f"{SESSIONS}/{session['id']}"
        body = {"status": "completed", "ended_at": now.isoformat()}
        beyond = auth_client.patch(path, {**body, "focused_seconds": 31 * 60}, format="json")
        assert beyond.status_code == 422
        assert beyond.json()["code"] == "focus_seconds_exceed_duration"
        within = auth_client.patch(path, {**body, "focused_seconds": 30 * 60}, format="json")
        assert within.status_code == 200
        too_long = auth_client.patch(
            path,
            {**body, "ended_at": (started + timedelta(hours=25)).isoformat()},
            format="json",
        )
        assert too_long.status_code == 400

    def test_list_delete_and_isolation(self, auth_client, user, other_user, linked):
        habit, series = linked
        now = datetime.now(UTC)
        block(user, series, now - timedelta(minutes=10), now + timedelta(hours=1))
        session_id = start(auth_client, habit).json()["session"]["id"]
        listing = auth_client.get(SESSIONS).json()
        assert [s["id"] for s in listing["results"]] == [session_id] and set(listing) == {
            "next",
            "previous",
            "results",
        }
        theirs = make_habit(other_user, datetime.now(UTC).date())
        their_session = FocusSession.objects.create(
            user=other_user,
            habit=theirs,
            config=CONFIG,
            started_at=datetime.now(UTC),
            status="in_progress",
            source="timer",
            updated_at=datetime.now(UTC),
        )
        assert (
            auth_client.patch(
                f"{SESSIONS}/{their_session.id}", {"note": "x"}, format="json"
            ).status_code
            == 404
        )
        assert auth_client.delete(f"{SESSIONS}/{their_session.id}").status_code == 404
        assert auth_client.delete(f"{SESSIONS}/{session_id}").status_code == 204
        assert FocusSession.objects.get(id=session_id).is_deleted


class TestMidnight:
    def test_r16_session_across_midnight_is_split_by_overlap(self, user):
        user.timezone = "UTC"
        start_at = datetime(2026, 11, 8, 23, 0, tzinfo=UTC)
        split = split_by_local_date(user, start_at, start_at + timedelta(hours=2), 3600)
        assert split == {datetime(2026, 11, 8).date(): 1800, datetime(2026, 11, 9).date(): 1800}

    def test_r16_split_respects_the_user_timezone(self, user):
        user.timezone = "America/Bogota"  # 04:00 UTC is 23:00 the day before
        start_at = datetime(2026, 11, 9, 4, 0, tzinfo=UTC)
        split = split_by_local_date(user, start_at, start_at + timedelta(hours=2), 7200)
        assert split == {datetime(2026, 11, 8).date(): 3600, datetime(2026, 11, 9).date(): 3600}

    def test_session_time_feeds_period_results(self, user, linked):
        habit, _series = linked
        day_start = datetime.now(UTC).replace(
            hour=12, minute=0, second=0, microsecond=0
        ) - timedelta(days=2)
        user.timezone = "UTC"
        user.save()
        FocusSession.objects.create(
            user=user,
            habit=habit,
            config=CONFIG,
            started_at=day_start,
            ended_at=day_start + timedelta(hours=3),
            focused_seconds=2 * 3600 + 600,
            status="completed",
            source="timer",
            updated_at=day_start,
        )
        evaluate_habit(habit)
        result = PeriodResult.objects.get(habit=habit, period_start=day_start.date())
        assert result.total_value == 130 and result.met_minimum


def test_sessions_are_filtered_by_the_label_of_their_habit(auth_client, linked, user, other_user):
    habit, series = linked
    now = datetime.now(UTC)
    block(user, series, now - timedelta(minutes=10), now + timedelta(hours=1))
    label = Label.objects.create(user=user, name="Casa", created_locale="es", name_key="casa")
    theirs = Label.objects.create(
        user=other_user, name="Casa", created_locale="es", name_key="casa"
    )
    session = start(auth_client, habit).json()["session"]["id"]
    assert auth_client.get(SESSIONS, {"label": str(label.id)}).json()["results"] == []
    Habit.objects.filter(id=habit.id).update(label=label)
    found = auth_client.get(SESSIONS, {"label": str(label.id)}).json()["results"]
    assert [row["id"] for row in found] == [session]
    assert auth_client.get(SESSIONS, {"label": str(theirs.id)}).json()["results"] == []
    assert auth_client.get(SESSIONS, {"label": "x"}).status_code == 400


def test_session_on_an_archived_habit_is_refused(auth_client, linked):
    habit, _series = linked
    Habit.objects.filter(id=habit.id).update(status="archived")
    response = start(auth_client, habit)
    assert response.status_code == 422 and response.json()["code"] == "habit_archived"
    assert not FocusSession.objects.filter(habit=habit).exists()


def test_sync_push_rejects_a_new_session_on_an_archived_habit(auth_client, linked):
    habit, _series = linked
    Habit.objects.filter(id=habit.id).update(status="archived")
    started = datetime.now(UTC) - timedelta(hours=1)
    state = {
        "id": str(uuid.uuid4()),
        "habit": str(habit.id),
        "config": CONFIG,
        "started_at": started.isoformat(),
        "ended_at": None,
        "focused_seconds": 0,
        "cycles_completed": 0,
        "status": "in_progress",
        "source": "timer",
        "updated_at": started.isoformat(),
    }
    body = auth_client.post(
        "/api/v1/sync/push",
        {
            "device_id": "d-1",
            "operations": [{"entity": "focus_session", "op": "upsert", "data": state}],
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY=uuid.uuid4().hex,
    ).json()
    assert (body["results"][0]["status"], body["results"][0]["code"]) == (
        "rejected",
        "habit_archived",
    )


def test_a_removed_preset_or_block_reaches_devices(auth_client, user, linked):
    """SET_NULL alone skips change_seq: the sessions are pulled again without the link."""
    habit, series = linked
    now = datetime.now(UTC)
    preset = FocusPreset.objects.create(
        user=user, name="Deep", work_minutes=50, break_minutes=10, cycles=2
    )
    block = CalendarEventInstance.objects.create(
        user=user, series=series, external_id="b", start_at=now, end_at=now + timedelta(hours=1)
    )
    session = FocusSession.objects.create(
        user=user,
        habit=habit,
        config=CONFIG,
        started_at=now,
        status="in_progress",
        preset=preset,
        event_instance=block,
        updated_at=now,
    )
    cursor = auth_client.get("/api/v1/sync/pull").json()["next_cursor"]
    preset.delete()
    block.delete()
    changes = auth_client.get("/api/v1/sync/pull", {"cursor": cursor}).json()["changes"]
    pulled = [c["data"] for c in changes if c["entity"] == "focus_session"]
    assert pulled and pulled[-1]["id"] == str(session.id)
    assert pulled[-1]["preset"] is None and pulled[-1]["event_instance"] is None


def test_sync_push_keeps_a_session_past_its_block_with_the_time_until_its_end(
    auth_client, user, linked
):
    """Started offline, the device does not know when the block ends."""
    habit, series = linked
    started = datetime.now(UTC) - timedelta(hours=1)
    current = block(user, series, started, started + timedelta(minutes=30))
    state = {
        "id": str(uuid.uuid4()),
        "habit": str(habit.id),
        "config": CONFIG,
        "started_at": started.isoformat(),
        "ended_at": (started + timedelta(minutes=50)).isoformat(),
        "focused_seconds": 45 * 60,
        "cycles_completed": 1,
        "status": "completed",
        "updated_at": (started + timedelta(minutes=50)).isoformat(),
    }
    body = auth_client.post(
        "/api/v1/sync/push",
        {
            "device_id": "d-1",
            "operations": [{"entity": "focus_session", "op": "upsert", "data": state}],
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY=uuid.uuid4().hex,
    ).json()
    assert body["results"][0]["status"] == "applied", body
    session = FocusSession.objects.get(id=state["id"])
    assert (session.event_instance_id, session.focused_seconds) == (current.id, 30 * 60)
