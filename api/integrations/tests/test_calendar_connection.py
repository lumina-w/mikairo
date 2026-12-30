"""Flow 12: reconnecting, excluding and linking keep calendar habits linked."""

from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4

import pytest

from core import crypto
from goals.models import Goal
from goals.tests.helpers import make_goal
from habits.models import Habit
from integrations.models import CalendarConnection, CalendarEventSeries, CalendarSource
from integrations.services.sync import sync_connection
from integrations.tests.test_calendar import CALENDARS, connect, event
from tracking.tests.helpers import TODAY, make_habit, subcategory

pytestmark = pytest.mark.django_db


def now():
    return datetime.now(UTC)


def link(user, series):
    habit = make_habit(user, TODAY, unit="hours")
    Habit.objects.filter(id=habit.id).update(link_type="calendar", calendar_series_id=series.id)
    habit.refresh_from_db()
    return habit


def habit_payload(series, title="Deep work"):
    sub = subcategory()
    goal = Goal.objects.filter(user=series.user, area_id=sub.category.area_id).first()
    return {
        "subcategory": str(sub.id),
        "goal": str((goal or make_goal(series.user, sub)).id),
        "title": title,
        "link_type": "calendar",
        "unit": "minutes",
        "minimum": 120,
        "target": 120,
        "frequency": "daily",
        "calendar_series": str(series.id),
    }


def go_to_error(user):
    CalendarConnection.objects.filter(user=user).update(status="error", last_error="invalid_grant")


class TestReconnect:
    def test_same_account_keeps_choices_series_and_links(self, auth_client, user, fake):
        fake.events = [event("i1", series="s1")]
        connect(auth_client)
        first = CalendarConnection.objects.get(user=user)
        series = CalendarEventSeries.objects.get()
        habit = link(user, series)
        CalendarSource.objects.filter(external_id="work@group").update(included=True)
        go_to_error(user)
        fake.calendars = [
            *CALENDARS,
            {"id": "new@group", "name": "New", "color": "#333", "primary": False},
        ]

        response = connect(auth_client)

        assert response["Location"].endswith("result=connected")
        connection = CalendarConnection.objects.get(user=user)
        assert connection.id == first.id
        assert (connection.status, connection.last_error) == ("active", "")
        assert crypto.decrypt(connection.access_token) == "access-1"
        included = dict(CalendarSource.objects.values_list("external_id", "included"))
        assert included == {"ana@example.com": True, "work@group": True, "new@group": False}
        assert CalendarEventSeries.objects.get(source__is_primary=True).id == series.id
        habit.refresh_from_db()
        assert habit.calendar_series_id == series.id and not habit.calendar_link_broken

    def test_a_calendar_the_account_lost_takes_its_links(self, auth_client, user, fake):
        fake.events = [event("i1", series="s1")]
        connect(auth_client)
        work = CalendarSource.objects.get(external_id="work@group")
        series = CalendarEventSeries.objects.create(
            user=user, source=work, external_id="w1", title="Work block"
        )
        habit = link(user, series)
        go_to_error(user)
        fake.calendars = [CALENDARS[0]]
        connect(auth_client)
        assert not CalendarSource.objects.filter(external_id="work@group").exists()
        habit.refresh_from_db()
        assert habit.calendar_link_broken

    def test_another_account_replaces_the_connection_and_breaks_links(
        self, auth_client, user, fake
    ):
        fake.events = [event("i1", series="s1")]
        connect(auth_client)
        old = CalendarConnection.objects.get(user=user)
        habit = link(user, CalendarEventSeries.objects.get())
        go_to_error(user)
        fake.calendars = [{"id": "other@example.com", "name": "O", "color": "#1", "primary": True}]
        connect(auth_client)
        connection = CalendarConnection.objects.get(user=user)
        assert connection.id != old.id and connection.account_email == "other@example.com"
        assert fake.revoked  # the old account's token
        habit.refresh_from_db()
        assert habit.calendar_link_broken

    def test_an_active_connection_still_refuses_a_second_connect(self, auth_client):
        connect(auth_client)
        response = auth_client.post("/api/v1/integrations/google-calendar/connect")
        assert response.status_code == 409


class TestReturnTo:
    @pytest.mark.parametrize(
        ("return_to", "path"),
        [("settings", "/settings/calendar"), ("today", "/today"), ("habit_form", "/habits/new")],
    )
    def test_callback_goes_back_to_the_starting_screen(self, auth_client, return_to, path):
        response = connect(auth_client, return_to=return_to)
        assert response["Location"] == f"http://app.testserver{path}?result=connected"

    def test_default_and_unknown_values(self, auth_client):
        assert connect(auth_client)["Location"].startswith(
            "http://app.testserver/settings/calendar"
        )
        response = auth_client.post(
            "/api/v1/integrations/google-calendar/connect", {"return_to": "/evil"}, format="json"
        )
        assert response.status_code == 400

    def test_a_bad_state_still_goes_back_to_the_starting_screen(self, auth_client):
        url = auth_client.post(
            "/api/v1/integrations/google-calendar/connect", {"return_to": "today"}, format="json"
        ).json()["authorization_url"]
        assert parse_qs(urlsplit(url).query)["state"]
        response = auth_client.get(
            "/api/v1/integrations/google-calendar/callback", {"code": "c", "state": "wrong"}
        )
        assert response["Location"] == "http://app.testserver/today?result=error&code=invalid_state"


class TestKeptSeries:
    def test_including_a_calendar_again_revives_its_habits(self, auth_client, user, fake):
        fake.events = [event("i1", series="s1"), event("i2")]
        connect(auth_client)
        series = CalendarEventSeries.objects.get(external_id="s1")
        habit = link(user, series)
        source = CalendarSource.objects.get(is_primary=True)
        url = f"/api/v1/integrations/calendar/sources/{source.id}"
        auth_client.patch(url, {"included": False})
        assert list(CalendarEventSeries.objects.values_list("external_id", flat=True)) == ["s1"]

        auth_client.patch(url, {"included": True})

        series.refresh_from_db()
        habit.refresh_from_db()
        assert series.is_active and not habit.calendar_link_broken
        assert habit.calendar_series_id == series.id

    def test_a_full_resync_keeps_the_linked_series_id(self, auth_client, user, fake):
        fake.events = [event("i1", series="s1")]
        connect(auth_client)
        series = CalendarEventSeries.objects.get()
        habit = link(user, series)
        fake.expired = True
        fake.full_events = [event("i5", series="s1")]
        assert sync_connection(CalendarConnection.objects.get(user=user))
        assert CalendarEventSeries.objects.get().id == series.id
        habit.refresh_from_db()
        assert not habit.calendar_link_broken

    def test_unlinked_series_that_disappear_are_not_kept(self, auth_client, user, fake):
        fake.events = [event("i1", series="s1"), event("i2", series="s2")]
        connect(auth_client)
        link(user, CalendarEventSeries.objects.get(external_id="s1"))
        fake.events = [
            {"id": "i1", "status": "cancelled", "recurringEventId": "s1"},
            {"id": "i2", "status": "cancelled", "recurringEventId": "s2"},
        ]
        assert sync_connection(CalendarConnection.objects.get(user=user))
        assert list(CalendarEventSeries.objects.values_list("external_id", "is_active")) == [
            ("s1", False)
        ]


class TestHeldSeries:
    def test_a_calendar_habit_needs_a_goal(self, auth_client, user, fake):
        fake.events = [event("i1", series="s1")]
        connect(auth_client)
        payload = habit_payload(CalendarEventSeries.objects.get())
        del payload["goal"]
        response = auth_client.post(
            "/api/v1/habits", payload, format="json", HTTP_IDEMPOTENCY_KEY=str(uuid4())
        )
        assert response.json()["errors"]["goal"][0]["code"] == "required"

    def test_a_series_takes_one_active_habit(self, auth_client, user, fake):
        fake.events = [event("i1", series="s1")]
        connect(auth_client)
        series = CalendarEventSeries.objects.get()
        first = auth_client.post(
            "/api/v1/habits", habit_payload(series), HTTP_IDEMPOTENCY_KEY=str(uuid4())
        )
        assert first.status_code == 201
        second = auth_client.post(
            "/api/v1/habits",
            habit_payload(series, "Read papers"),
            HTTP_IDEMPOTENCY_KEY=str(uuid4()),
        )
        assert second.status_code == 409
        body = second.json()
        assert body["code"] == "calendar_series_taken"
        assert body["existing_id"] == first.json()["id"]
        listing = auth_client.get("/api/v1/calendar/series").json()["results"][0]
        assert listing["held_by"] == first.json()["id"]

    def test_relinking_to_a_held_series_is_refused(self, auth_client, user, fake):
        fake.events = [
            event("i1", series="s1"),
            event("i2", series="s2", start=now() + timedelta(days=1)),
        ]
        connect(auth_client)
        s1 = CalendarEventSeries.objects.get(external_id="s1")
        s2 = CalendarEventSeries.objects.get(external_id="s2")
        holder = auth_client.post(
            "/api/v1/habits", habit_payload(s1), HTTP_IDEMPOTENCY_KEY=str(uuid4())
        ).json()
        other = auth_client.post(
            "/api/v1/habits", habit_payload(s2, "Read papers"), HTTP_IDEMPOTENCY_KEY=str(uuid4())
        ).json()
        response = auth_client.patch(
            f"/api/v1/habits/{other['id']}", {"calendar_series": str(s1.id)}, format="json"
        )
        assert response.status_code == 409
        assert response.json()["existing_id"] == holder["id"]
        same = auth_client.patch(
            f"/api/v1/habits/{holder['id']}", {"calendar_series": str(s1.id)}, format="json"
        )
        assert same.status_code == 200

    def test_archiving_frees_the_series_and_unarchiving_flags_the_habit(
        self, auth_client, user, fake
    ):
        fake.events = [event("i1", series="s1")]
        connect(auth_client)
        series = CalendarEventSeries.objects.get()
        first = auth_client.post(
            "/api/v1/habits", habit_payload(series), HTTP_IDEMPOTENCY_KEY=str(uuid4())
        ).json()
        auth_client.post(f"/api/v1/habits/{first['id']}/archive")
        listing = auth_client.get("/api/v1/calendar/series").json()["results"][0]
        assert listing["held_by"] is None
        second = auth_client.post(
            "/api/v1/habits",
            habit_payload(series, "Read papers"),
            HTTP_IDEMPOTENCY_KEY=str(uuid4()),
        )
        assert second.status_code == 201

        response = auth_client.post(f"/api/v1/habits/{first['id']}/unarchive")

        assert response.status_code == 200
        habit = Habit.objects.get(id=first["id"])
        assert habit.status == "active"
        assert habit.calendar_series_id is None and habit.calendar_link_broken

    def test_unarchiving_keeps_a_free_series(self, auth_client, user, fake):
        fake.events = [event("i1", series="s1")]
        connect(auth_client)
        series = CalendarEventSeries.objects.get()
        first = auth_client.post(
            "/api/v1/habits", habit_payload(series), HTTP_IDEMPOTENCY_KEY=str(uuid4())
        ).json()
        auth_client.post(f"/api/v1/habits/{first['id']}/archive")
        auth_client.post(f"/api/v1/habits/{first['id']}/unarchive")
        habit = Habit.objects.get(id=first["id"])
        assert habit.calendar_series_id == series.id and not habit.calendar_link_broken


class TestOverlappingSeries:
    """R14: the calendar blocks of two active habits never share time."""

    def two(self, client, fake, first, second):
        fake.events = [event("i1", series="s1", **first), event("i2", series="s2", **second)]
        connect(client)
        return [CalendarEventSeries.objects.get(external_id=s) for s in ("s1", "s2")]

    def create(self, client, series, title="Deep work"):
        return client.post(
            "/api/v1/habits", habit_payload(series, title), HTTP_IDEMPOTENCY_KEY=str(uuid4())
        )

    def test_a_series_at_the_time_of_another_habit_is_refused(self, auth_client, fake):
        start = now() + timedelta(days=1)
        s1, s2 = self.two(
            auth_client, fake, {"start": start}, {"start": start + timedelta(hours=1)}
        )
        first = self.create(auth_client, s1).json()
        response = self.create(auth_client, s2, "Read papers")
        assert response.status_code == 409
        assert response.json()["code"] == "calendar_series_overlaps"
        assert response.json()["existing_id"] == first["id"]
        listing = auth_client.get("/api/v1/calendar/series").json()["results"]
        assert {row["id"]: row["overlaps_with"] for row in listing} == {
            str(s1.id): None,
            str(s2.id): first["id"],
        }

    def test_blocks_that_only_touch_are_allowed(self, auth_client, fake):
        start = now() + timedelta(days=1)
        s1, s2 = self.two(
            auth_client, fake, {"start": start}, {"start": start + timedelta(hours=2)}
        )
        assert self.create(auth_client, s1).status_code == 201
        assert self.create(auth_client, s2, "Read papers").status_code == 201

    def test_relinking_ignores_the_blocks_it_leaves(self, auth_client, fake):
        start = now() + timedelta(days=1)
        s1, s2 = self.two(auth_client, fake, {"start": start}, {"start": start})
        habit = self.create(auth_client, s1).json()
        response = auth_client.patch(
            f"/api/v1/habits/{habit['id']}", {"calendar_series": str(s2.id)}, format="json"
        )
        assert response.status_code == 200

    def test_past_blocks_and_archived_habits_leave_the_time_free(self, auth_client, fake):
        start = now() + timedelta(days=1)
        s1, s2 = self.two(auth_client, fake, {"start": start}, {"start": start})
        first = self.create(auth_client, s1).json()
        assert auth_client.post(f"/api/v1/habits/{first['id']}/archive").status_code == 200
        assert self.create(auth_client, s2, "Read papers").status_code == 201
        back = auth_client.post(f"/api/v1/habits/{first['id']}/unarchive").json()
        assert back["calendar_link_broken"] and back["calendar_series"] is None

    def test_another_user_never_takes_the_time(self, auth_client, other_user, fake):
        start = now() + timedelta(days=1)
        s1, s2 = self.two(auth_client, fake, {"start": start}, {"start": start})
        habit = link(other_user, s1)
        Habit.objects.filter(id=habit.id).update(status="active")
        assert self.create(auth_client, s2).status_code == 201
