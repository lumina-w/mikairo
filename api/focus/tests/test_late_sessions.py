"""Sessions whose block was deleted or moved before they ended or arrived (R14)."""

import uuid
from datetime import UTC, datetime, timedelta

import pytest

from focus.models import FocusSession
from habits.selectors.calendar_days import due_days
from integrations.models import (
    CalendarConnection,
    CalendarEventInstance,
    CalendarEventSeries,
    CalendarSource,
)
from integrations.services.links import break_links, changing_events
from tracking.models import PeriodResult
from tracking.tests.helpers import NOW, TODAY, make_habit

pytestmark = pytest.mark.django_db
CONFIG = {"work_minutes": 25, "break_minutes": 5, "long_break_minutes": None, "cycles": 4}
START = datetime(2026, 11, 9, 14, tzinfo=UTC)  # 09:00 in Bogota


@pytest.fixture
def clock(monkeypatch):
    """Sets "now"; 10:00 in Bogota, 20 minutes after the session, to begin with."""

    def at(moment):
        monkeypatch.setattr("django.utils.timezone.now", lambda: moment)

    at(NOW)
    return at


def linked(owner):
    """A calendar habit and the block of today from 09:00 to 10:00."""
    owner.timezone = "America/Bogota"
    owner.save()
    connection = CalendarConnection.objects.create(user=owner, access_token="x")
    source = CalendarSource.objects.create(
        user=owner, connection=connection, external_id="c", name="Work", included=True
    )
    series = CalendarEventSeries.objects.create(
        user=owner, source=source, external_id="s", title="Focus"
    )
    habit = make_habit(
        owner,
        TODAY,
        unit="minutes",
        minimum=30,
        target=60,
        link_type="calendar",
        calendar_series_id=series.id,
        follows_calendar=True,
    )
    block = CalendarEventInstance.objects.create(
        user=owner,
        series=series,
        external_id="b",
        start_at=START,
        end_at=START + timedelta(hours=1),
    )
    return habit, block


def state(habit, minutes=40, **extra):
    ended = START + timedelta(minutes=minutes)
    return {
        "id": str(uuid.uuid4()),
        "habit": str(habit.id),
        "config": CONFIG,
        "started_at": START.isoformat(),
        "ended_at": ended.isoformat(),
        "focused_seconds": minutes * 60,
        "cycles_completed": 1,
        "status": "completed",
        "updated_at": ended.isoformat(),
        **extra,
    }


def push(client, data):
    response = client.post(
        "/api/v1/sync/push",
        {
            "device_id": "d-1",
            "operations": [{"entity": "focus_session", "op": "upsert", "data": data}],
        },
        format="json",
        HTTP_IDEMPOTENCY_KEY=uuid.uuid4().hex,
    )
    return response.json()["results"][0]


def delete(block, learned=NOW):
    with changing_events(block.user, [block.series_id], learned):
        block.delete()


def test_it_is_kept_and_holds_its_day(auth_client, user, clock):
    habit, block = linked(user)
    data = state(habit, event_instance=str(block.id))
    delete(block)
    result = push(auth_client, data)
    assert result["status"] == "applied", result
    session = FocusSession.objects.get(id=data["id"])
    assert (session.event_instance_id, session.focused_seconds) == (None, 40 * 60)
    assert due_days(habit, TODAY, TODAY) == {TODAY}


def test_sending_it_again_changes_nothing(auth_client, user, clock):
    habit, block = linked(user)
    delete(block)
    data = state(habit)
    assert push(auth_client, data)["status"] == "applied"
    assert push(auth_client, data)["status"] == "duplicate"
    assert FocusSession.objects.filter(habit=habit).count() == 1


def test_after_midnight_it_pays_the_closed_day_once(auth_client, user, clock):
    habit, block = linked(user)
    delete(block)
    clock(NOW + timedelta(days=1))
    data = state(habit)
    assert push(auth_client, data)["status"] == "applied"
    balance = type(user).objects.get(id=user.id).coin_balance
    assert balance > 0
    assert push(auth_client, data)["status"] == "duplicate"
    assert type(user).objects.get(id=user.id).coin_balance == balance
    assert PeriodResult.objects.get(habit=habit, horizon="day").met_minimum


def test_a_moved_block_answers_for_it_too(auth_client, user, clock):
    habit, block = linked(user)
    with changing_events(user, [block.series_id], NOW):
        block.start_at += timedelta(days=1)
        block.end_at += timedelta(days=1)
        block.save()
    result = push(auth_client, state(habit, event_instance=str(block.id)))
    assert result["status"] == "applied", result
    assert due_days(habit, TODAY, TODAY) == {TODAY}


def test_a_lost_series_answers_for_it_too(auth_client, user, clock):
    habit, block = linked(user)
    series = block.series_id
    delete(block)
    break_links(user, [series])
    CalendarConnection.objects.all().delete()
    assert push(auth_client, state(habit))["status"] == "applied"


def test_its_time_stops_at_the_end_of_the_block(auth_client, user, clock):
    habit, block = linked(user)
    delete(block, NOW + timedelta(minutes=30))
    clock(NOW + timedelta(hours=1))
    data = state(habit, minutes=80)
    assert push(auth_client, data)["status"] == "applied"
    assert FocusSession.objects.get(id=data["id"]).focused_seconds == 60 * 60


def test_started_online_and_closed_offline(auth_client, user, clock):
    habit, block = linked(user)
    data = state(habit, event_instance=str(block.id))
    FocusSession.objects.create(
        id=data["id"],
        user=user,
        habit=habit,
        event_instance=block,
        config=CONFIG,
        started_at=START,
        status="in_progress",
        source="timer",
        updated_at=START,
    )
    delete(block)
    result = push(auth_client, data)
    assert result["status"] == "applied", result
    assert due_days(habit, TODAY, TODAY) == {TODAY}


def finish(client, session_id, minutes=40):
    return client.patch(
        f"/api/v1/focus/sessions/{session_id}",
        {
            "ended_at": (START + timedelta(minutes=minutes)).isoformat(),
            "focused_seconds": minutes * 60,
            "status": "completed",
        },
        format="json",
    )


def test_offline_and_running_when_the_removal_was_known(auth_client, user, clock):
    habit, block = linked(user)
    delete(block, START + timedelta(minutes=10))
    assert push(auth_client, state(habit))["status"] == "applied"
    assert due_days(habit, TODAY, TODAY) == {TODAY}


def test_online_and_running_when_the_removal_was_known(auth_client, user, clock):
    habit, block = linked(user)
    clock(START)
    data = state(habit)
    started = {key: data[key] for key in ("id", "habit", "config", "started_at")}
    started["updated_at"] = data["started_at"]
    assert auth_client.post("/api/v1/focus/sessions", started, format="json").status_code == 201
    delete(block, START + timedelta(minutes=10))
    clock(NOW)
    too_long = finish(auth_client, data["id"], minutes=61)
    assert too_long.json()["code"] == "focus_seconds_exceed_duration"
    assert finish(auth_client, data["id"]).status_code == 200
    assert due_days(habit, TODAY, TODAY) == {TODAY}


def test_a_start_that_arrives_after_the_removal_is_taken(auth_client, user, clock):
    habit, block = linked(user)
    early = (START - timedelta(minutes=4)).isoformat()
    delete(block, START - timedelta(minutes=2))
    data = state(habit, started_at=early)
    started = {key: data[key] for key in ("id", "habit", "config", "started_at")}
    started["updated_at"] = early
    assert auth_client.post("/api/v1/focus/sessions", started, format="json").status_code == 201
    assert finish(auth_client, data["id"]).status_code == 200
    assert due_days(habit, TODAY, TODAY) == {TODAY}


def test_an_unmet_session_leaves_the_day_as_not_due(auth_client, user, clock):
    habit, block = linked(user)
    delete(block, START + timedelta(minutes=5))
    assert push(auth_client, state(habit, minutes=10))["status"] == "applied"
    assert due_days(habit, TODAY, TODAY) == frozenset()


def test_started_after_the_removal_was_known_is_refused(auth_client, user, clock):
    habit, block = linked(user)
    delete(block, START - timedelta(minutes=1))
    result = push(auth_client, state(habit))
    assert (result["status"], result["code"]) == ("rejected", "focus_no_block")
    assert due_days(habit, TODAY, TODAY) == frozenset()


def test_the_lost_block_of_another_user_helps_nobody(auth_client, user, other_user, clock):
    mine, block = linked(user)
    theirs, other_block = linked(other_user)
    delete(other_block)
    block.delete()
    assert push(auth_client, state(mine))["code"] == "focus_no_block"
    assert push(auth_client, state(theirs))["status"] == "rejected"
    assert not FocusSession.objects.exists()
