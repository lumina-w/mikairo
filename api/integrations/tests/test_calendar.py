"""Google Calendar integration with a fake provider (no network)."""

from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4

import pytest
import requests
from allauth.socialaccount.models import SocialAccount
from rest_framework.test import APIClient

from core import crypto
from core.models import AuditAction, AuditLog
from core.time import local_midnight, local_today
from goals.tests.helpers import make_goal
from habits.models import Habit
from integrations.models import (
    CalendarConnection,
    CalendarEventInstance,
    CalendarEventSeries,
    CalendarSource,
)
from integrations.providers.google import SCOPES, ProviderError, SyncResult, TokenSet, _raise_for
from integrations.selectors.calendar import event_days, upcoming_days
from integrations.services.sync import sync_connection
from integrations.signals import calendar_link_broken, calendar_sync_error
from integrations.tasks import renew_calendar_windows
from notifications.models import Notification
from tracking.tests.helpers import TODAY, make_habit, subcategory

pytestmark = pytest.mark.django_db


class FakeProvider:
    events: list = []
    full_events: list | None = None
    expired = False
    scopes = list(SCOPES)
    revoked: list = []
    fail: str | None = None
    calendars: list = []
    broken: dict = {}

    def authorization_url(self, state, challenge, login_hint=""):
        from integrations.providers.google import GoogleCalendarProvider

        return GoogleCalendarProvider().authorization_url(state, challenge, login_hint)

    def exchange_code(self, code, verifier):
        assert verifier
        return TokenSet(
            "access-1", "refresh-1", datetime.now(UTC) + timedelta(hours=1), self.scopes
        )

    def refresh(self, token):
        if self.fail:
            raise ProviderError(self.fail)
        return TokenSet("access-2", "", datetime.now(UTC) + timedelta(hours=1), list(SCOPES))

    def revoke(self, token):
        FakeProvider.revoked.append(token)

    def list_calendars(self, token):
        return list(self.calendars)

    def sync_events(self, token, calendar_id, sync_token, start, end):
        if calendar_id in self.broken:
            raise self.broken[calendar_id]
        if self.expired and sync_token:
            FakeProvider.expired = False
            return SyncResult(full_resync_required=True)
        events = (
            self.full_events if (not sync_token and self.full_events is not None) else self.events
        )
        return SyncResult(events=list(events), next_sync_token=f"tok-{calendar_id}")


CALENDARS = [
    {"id": "ana@example.com", "name": "Ana", "color": "#111", "primary": True},
    {"id": "work@group", "name": "Work", "color": "#222", "primary": False},
]


def event(eid, series=None, start=None, hours=2, status="confirmed", title="Focus block"):
    start = start or datetime.now(UTC) + timedelta(hours=1)
    data = {
        "id": eid,
        "status": status,
        "summary": title,
        "start": {"dateTime": start.isoformat()},
        "end": {"dateTime": (start + timedelta(hours=hours)).isoformat()},
    }
    if series:
        data["recurringEventId"] = series
    return data


@pytest.fixture(autouse=True)
def fake(monkeypatch):
    FakeProvider.events, FakeProvider.full_events, FakeProvider.expired = [], None, False
    FakeProvider.scopes, FakeProvider.revoked, FakeProvider.fail = list(SCOPES), [], None
    FakeProvider.calendars, FakeProvider.broken = list(CALENDARS), {}
    monkeypatch.setattr("integrations.services.oauth.get_provider", lambda *a: FakeProvider())
    monkeypatch.setattr("integrations.services.sync.get_provider", lambda *a: FakeProvider())
    monkeypatch.setattr("django.db.transaction.on_commit", lambda func, **kw: func())
    return FakeProvider


def connect(client, **body):
    url = client.post("/api/v1/integrations/google-calendar/connect", body, format="json").json()[
        "authorization_url"
    ]
    state = parse_qs(urlsplit(url).query)["state"][0]
    return client.get(
        "/api/v1/integrations/google-calendar/callback", {"code": "c", "state": state}
    )


class TestOAuth:
    def test_authorization_url_has_pkce_state_and_readonly_scope(self, auth_client):
        url = auth_client.post("/api/v1/integrations/google-calendar/connect").json()[
            "authorization_url"
        ]
        query = parse_qs(urlsplit(url).query)
        assert query["scope"] == [" ".join(SCOPES)]
        assert query["code_challenge_method"] == ["S256"] and query["code_challenge"][0]
        assert query["access_type"] == ["offline"] and query["state"][0]
        assert "login_hint" not in query

    def test_google_sign_in_account_is_preselected(self, auth_client, user):
        SocialAccount.objects.create(
            user=user, provider="google", uid="123", extra_data={"email": "ana.g@example.com"}
        )
        url = auth_client.post("/api/v1/integrations/google-calendar/connect").json()[
            "authorization_url"
        ]
        assert parse_qs(urlsplit(url).query)["login_hint"] == ["ana.g@example.com"]

    def test_callback_stores_encrypted_tokens_and_sources(self, auth_client, user, fake):
        fake.events = [event("e1")]
        response = connect(auth_client)
        assert response.status_code == 302 and response["Location"].endswith("result=connected")
        connection = CalendarConnection.objects.get(user=user)
        assert (
            connection.access_token != "access-1"
            and crypto.decrypt(connection.access_token) == "access-1"
        )
        assert connection.account_email == "ana@example.com"
        sources = {
            s.external_id: s.included for s in CalendarSource.objects.filter(connection=connection)
        }
        assert sources == {"ana@example.com": True, "work@group": False}
        assert CalendarEventInstance.objects.filter(user=user).count() == 1
        assert AuditLog.objects.filter(user=user, action=AuditAction.CALENDAR_CONNECT).exists()
        status = auth_client.get("/api/v1/integrations/calendar").json()
        assert status["connected"] and "access_token" not in str(status)

    def test_state_is_single_use(self, auth_client):
        url = auth_client.post("/api/v1/integrations/google-calendar/connect").json()[
            "authorization_url"
        ]
        state = parse_qs(urlsplit(url).query)["state"][0]
        auth_client.get(
            "/api/v1/integrations/google-calendar/callback", {"code": "c", "state": state}
        )
        CalendarConnection.objects.all().delete()
        again = auth_client.get(
            "/api/v1/integrations/google-calendar/callback", {"code": "c", "state": state}
        )
        assert "code=invalid_state" in again["Location"]

    def test_wrong_state_and_wider_scopes_are_refused(self, auth_client, fake):
        bad = auth_client.get(
            "/api/v1/integrations/google-calendar/callback", {"code": "c", "state": "x"}
        )
        assert "code=invalid_state" in bad["Location"]
        fake.scopes = [*SCOPES, "https://www.googleapis.com/auth/calendar"]
        refused = connect(auth_client)
        assert "code=invalid_scope" in refused["Location"] and fake.revoked
        assert not CalendarConnection.objects.exists()

    @pytest.mark.parametrize("granted", SCOPES)
    def test_a_partial_consent_is_refused(self, auth_client, fake, granted):
        fake.scopes = [granted]
        refused = connect(auth_client)
        assert "code=invalid_scope" in refused["Location"] and fake.revoked
        assert not CalendarConnection.objects.exists()

    def test_second_connection_is_refused(self, auth_client):
        connect(auth_client)
        assert auth_client.post("/api/v1/integrations/google-calendar/connect").status_code == 409

    def test_disconnect_revokes_and_breaks_links(self, auth_client, user, fake):
        fake.events = [event("i1", series="s1")]
        connect(auth_client)
        series = CalendarEventSeries.objects.get(user=user)
        habit = make_habit(user, TODAY, unit="hours")
        Habit.objects.filter(id=habit.id).update(link_type="calendar", calendar_series_id=series.id)
        assert auth_client.delete("/api/v1/integrations/google-calendar").status_code == 204
        assert fake.revoked and not CalendarConnection.objects.exists()
        habit.refresh_from_db()
        assert habit.calendar_link_broken and habit.link_type == "calendar"
        assert AuditLog.objects.filter(action=AuditAction.CALENDAR_DISCONNECT).exists()
        assert auth_client.delete("/api/v1/integrations/google-calendar").status_code == 404

    def test_account_deletion_revokes_and_breaks_links(self, auth_client, user, fake):
        from core import registry
        from integrations.services.oauth import end_connection_on_deletion

        assert end_connection_on_deletion in registry.deletion_hooks()
        fake.events = [event("i1", series="s1")]
        connect(auth_client)
        series = CalendarEventSeries.objects.get(user=user)
        habit = make_habit(user, TODAY, unit="hours")
        Habit.objects.filter(id=habit.id).update(link_type="calendar", calendar_series_id=series.id)
        end_connection_on_deletion(user)
        assert fake.revoked and not CalendarConnection.objects.exists()
        habit.refresh_from_db()
        # A cancelled deletion finds the habit with its history and the broken link (R14).
        assert habit.calendar_link_broken and habit.link_type == "calendar"


class TestSync:
    def test_incremental_sync_and_series_removal(self, auth_client, user, fake):
        fake.events = [event("i1", series="s1"), event("one")]
        connect(auth_client)
        series = CalendarEventSeries.objects.get(external_id="s1")
        habit = make_habit(user, TODAY, unit="hours")
        Habit.objects.filter(id=habit.id).update(link_type="calendar", calendar_series_id=series.id)
        broken = []

        def handler(sender, habit, **kw):
            broken.append(habit.id)

        calendar_link_broken.connect(handler)
        try:
            fake.events = [{"id": "i1", "status": "cancelled", "recurringEventId": "s1"}]
            assert sync_connection(CalendarConnection.objects.get(user=user))
        finally:
            calendar_link_broken.disconnect(handler)
        series.refresh_from_db()
        habit.refresh_from_db()
        assert not series.is_active and habit.calendar_link_broken and broken == [habit.id]

    def test_expired_sync_token_triggers_a_full_resync(self, auth_client, user, fake):
        fake.events = [event("i1", series="s1")]
        connect(auth_client)
        fake.expired = True
        fake.full_events = [event("i9", series="s9")]
        assert sync_connection(CalendarConnection.objects.get(user=user))
        assert set(CalendarEventSeries.objects.values_list("external_id", flat=True)) == {"s9"}

    def test_invalid_grant_needs_reauthorization(self, auth_client, user, fake):
        connect(auth_client)
        connection = CalendarConnection.objects.get(user=user)
        connection.token_expires_at = datetime.now(UTC) - timedelta(minutes=1)
        connection.save()
        fake.fail = "invalid_grant"
        seen = []

        def handler(sender, connection, code, **kw):
            seen.append(code)

        calendar_sync_error.connect(handler)
        try:
            assert sync_connection(connection) is False
        finally:
            calendar_sync_error.disconnect(handler)
        connection.refresh_from_db()
        assert (connection.status, connection.last_error, seen) == (
            "error",
            "invalid_grant",
            ["invalid_grant"],
        )

    def test_a_failing_calendar_does_not_stop_the_others(self, auth_client, user, fake):
        """Ana's calendar answers 404: Work still syncs and the user is told once."""
        connect(auth_client)
        CalendarSource.objects.update(included=True)
        connection = CalendarConnection.objects.get(user=user)
        fake.events = [event("i1", series="s1")]
        fake.broken = {"ana@example.com": ProviderError("provider_error", 404)}
        assert sync_connection(connection) is False
        assert sync_connection(connection) is False
        assert CalendarEventInstance.objects.get().series.source.external_id == "work@group"
        connection.refresh_from_db()
        assert (connection.status, connection.last_error) == ("active", "calendar_unavailable")
        notice = Notification.objects.get(user=user, type="calendar_sync_error")
        assert notice.payload == {"error_code": "calendar_unavailable"}
        fake.broken = {}
        assert sync_connection(connection)
        connection.refresh_from_db()
        assert connection.last_error == ""

    def test_a_temporary_failure_is_retried_after_the_others(self, auth_client, user, fake):
        connect(auth_client)
        CalendarSource.objects.update(included=True)
        connection = CalendarConnection.objects.get(user=user)
        fake.events = [event("i1", series="s1")]
        fake.broken = {"ana@example.com": ProviderError("provider_error", 503)}
        with pytest.raises(ProviderError):
            sync_connection(connection)
        assert CalendarEventInstance.objects.get().series.source.external_id == "work@group"
        connection.refresh_from_db()
        assert (connection.status, connection.last_error) == ("active", "provider_error")
        assert not Notification.objects.filter(type="calendar_sync_error").exists()

    def test_no_calendar_left_stops_the_connection(self, auth_client, user, fake):
        connect(auth_client)
        connection = CalendarConnection.objects.get(user=user)
        fake.broken = {"ana@example.com": ProviderError("provider_error", 403)}
        assert sync_connection(connection) is False
        connection.refresh_from_db()
        assert (connection.status, connection.last_error) == ("error", "calendar_unavailable")
        assert Notification.objects.filter(type="calendar_sync_error").count() == 1

    def test_the_window_moves_with_a_daily_full_sync(self, auth_client, user, fake):
        """A sync token never takes a new window: without it, the series of a linked habit
        would run out of events 60 days after connecting."""
        fake.events = [event("old", series="s1"), event("removed", series="s2")]
        connect(auth_client)
        series = CalendarEventSeries.objects.get(external_id="s1")
        fake.events = []
        fake.full_events = [
            event("old", series="s1"),
            event("new", series="s1", start=datetime.now(UTC) + timedelta(days=59)),
        ]
        assert renew_calendar_windows() == 1
        assert sync_connection(CalendarConnection.objects.get(user=user))
        assert set(CalendarEventInstance.objects.values_list("series_id", "external_id")) == {
            (series.id, "old"),
            (series.id, "new"),
        }
        assert not CalendarEventSeries.objects.filter(external_id="s2").exists()

    def test_a_failed_full_sync_keeps_the_events(self, auth_client, user, fake, monkeypatch):
        fake.events = [event("i1", series="s1")]
        connect(auth_client)
        calls = []

        def expired_then_down(self, token, calendar_id, sync_token, start, end):
            calls.append(sync_token)
            if sync_token:
                return SyncResult(full_resync_required=True)
            raise ProviderError("provider_error", 503)

        monkeypatch.setattr(FakeProvider, "sync_events", expired_then_down)
        with pytest.raises(ProviderError):
            sync_connection(CalendarConnection.objects.get(user=user))
        assert calls[-1] == "" and CalendarEventInstance.objects.count() == 1

    def test_events_outside_the_window_are_not_cached(self, auth_client, user, fake):
        fake.events = [event("far", start=datetime.now(UTC) + timedelta(days=90))]
        connect(auth_client)
        assert not CalendarEventInstance.objects.exists()


class TestProviderErrors:
    @pytest.mark.parametrize(
        ("status", "reason", "code"),
        [
            (403, "rateLimitExceeded", "rate_limited"),
            (403, "userRateLimitExceeded", "rate_limited"),
            (403, "quotaExceeded", "rate_limited"),
            (429, "tooManyRequests", "rate_limited"),
            (403, "privateCalendar", "provider_error"),
            (404, "notFound", "provider_error"),
            (503, "backendError", "provider_error"),
            (410, "fullSyncRequired", "sync_token_expired"),
            (401, "authError", "invalid_grant"),
        ],
    )
    def test_google_answers_become_stable_codes(self, status, reason, code):
        response = requests.Response()
        response.status_code = status
        response._content = f'{{"error": {{"errors": [{{"reason": "{reason}"}}]}}}}'.encode()
        with pytest.raises(ProviderError) as error:
            _raise_for(response)
        assert (error.value.code, error.value.status) == (code, status)


class TestSourcesSeriesEvents:
    def test_excluding_a_source_drops_its_events_and_breaks_links(self, auth_client, user, fake):
        fake.events = [event("i1", series="s1")]
        connect(auth_client)
        source = CalendarSource.objects.get(is_primary=True)
        series = CalendarEventSeries.objects.get()
        habit = make_habit(user, TODAY, unit="hours")
        Habit.objects.filter(id=habit.id).update(link_type="calendar", calendar_series_id=series.id)
        listing = auth_client.get("/api/v1/integrations/calendar/sources").json()
        assert listing["count"] == 2
        response = auth_client.patch(
            f"/api/v1/integrations/calendar/sources/{source.id}", {"included": False}
        )
        assert response.status_code == 200 and response.json()["included"] is False
        assert not CalendarEventInstance.objects.exists()
        # The linked series stays, inactive, so including the calendar again revives it.
        assert list(CalendarEventSeries.objects.values_list("id", "is_active")) == [
            (series.id, False)
        ]
        habit.refresh_from_db()
        assert habit.calendar_link_broken

    def test_series_and_events_listing(self, auth_client, user, fake):
        fake.events = [
            event("i1", series="s1"),
            event("i2", series="s1", start=datetime.now(UTC) + timedelta(days=1)),
        ]
        connect(auth_client)
        series = auth_client.get("/api/v1/calendar/series").json()
        assert (
            series["count"] == 1
            and series["results"][0]["is_recurring"]
            and series["results"][0]["next_instance"]
        )
        today = TODAY if datetime.now(UTC).date() <= TODAY else datetime.now(UTC).date()
        events = auth_client.get(
            "/api/v1/calendar/events",
            {"from": str(today - timedelta(days=1)), "to": str(today + timedelta(days=3))},
        )
        assert events.status_code == 200 and len(events.json()) == 2
        too_long = auth_client.get(
            "/api/v1/calendar/events", {"from": str(today), "to": str(today + timedelta(days=70))}
        )
        assert too_long.status_code == 400

    def test_series_say_the_days_a_habit_would_be_due(self, auth_client, user, other_user, fake):
        noon = local_midnight(user, local_today(user)) + timedelta(hours=12)
        fake.events = [
            event("past", series="s1", start=noon - timedelta(days=3)),
            event("gone", series="s1", start=noon + timedelta(days=1), status="cancelled"),
            event("i2", series="s1", start=noon + timedelta(days=2)),
            event("i2b", series="s1", start=noon + timedelta(days=2, hours=4)),
            *(event(f"w{n}", series="s1", start=noon + timedelta(days=2 + 7 * n)) for n in (1, 2)),
        ]
        connect(auth_client)
        [series] = auth_client.get("/api/v1/calendar/series").json()["results"]
        first = local_today(user) + timedelta(days=2)
        assert series["weekdays"] == [first.isoweekday()]
        assert series["next_days"] == [str(first + timedelta(days=7 * n)) for n in range(3)]
        ids = [series["id"]]
        assert upcoming_days(other_user, ids) == {}
        assert event_days(other_user, ids[0], first, first) == set()

    def test_series_need_a_session(self):
        assert APIClient().get("/api/v1/calendar/series").status_code in (401, 403)

    def test_a_sync_closes_the_past_days_before_it_changes_them(self, auth_client, user, fake):
        today = local_today(user)
        yesterday = today - timedelta(days=1)
        start = local_midnight(user, yesterday) + timedelta(hours=12)
        fake.events = [event("i1", series="s1", start=start), event("i2", series="s1")]
        connect(auth_client)
        habit = make_habit(
            user,
            yesterday,
            unit="minutes",
            minimum=30,
            link_type="calendar",
            calendar_series_id=CalendarEventSeries.objects.get().id,
            follows_calendar=True,
        )
        fake.events = [event("i1", series="s1", start=start, status="cancelled")]
        sync_connection(CalendarConnection.objects.get(user=user))
        assert list(habit.calendar_days.values_list("date", "due")) == [(yesterday, True)]
        # The blocks it removed answer for the sessions not sent yet; the others stay.
        assert habit.lost_blocks.get().start_at == start

    def test_disconnecting_keeps_the_past_days(self, auth_client, user, fake):
        yesterday = local_today(user) - timedelta(days=1)
        start = local_midnight(user, yesterday) + timedelta(hours=12)
        fake.events = [event("i1", series="s1", start=start)]
        connect(auth_client)
        habit = make_habit(
            user,
            yesterday,
            unit="minutes",
            minimum=30,
            link_type="calendar",
            calendar_series_id=CalendarEventSeries.objects.get().id,
            follows_calendar=True,
        )
        auth_client.delete("/api/v1/integrations/google-calendar")
        habit.refresh_from_db()
        assert habit.calendar_link_broken
        assert list(habit.calendar_days.values_list("date", "due")) == [(yesterday, True)]
        assert habit.lost_blocks.get().start_at == start

    def test_habit_can_link_to_an_active_series(self, auth_client, user, fake):
        fake.events = [event("i1", series="s1")]
        connect(auth_client)
        series = CalendarEventSeries.objects.get()
        payload = {
            "subcategory": str(subcategory().id),
            "goal": str(make_goal(user, subcategory()).id),
            "title": "Deep work",
            "link_type": "calendar",
            "unit": "minutes",
            "minimum": 120,
            "target": 120,
            "calendar_series": str(series.id),
        }
        created = auth_client.post("/api/v1/habits", payload, HTTP_IDEMPOTENCY_KEY=str(uuid4()))
        assert created.status_code == 201
        assert created.json()["calendar_series_detail"]["title"] == "Focus block"
        assert created.json()["follows_calendar"] is True
        assert Habit.objects.get().calendar_linked_at is not None
        payload["calendar_series"] = None
        assert (
            auth_client.post("/api/v1/habits", payload, HTTP_IDEMPOTENCY_KEY=str(uuid4())).json()[
                "code"
            ]
            == "calendar_series_invalid"
        )

    def test_another_users_source_answers_404(self, auth_client, other_user):
        connection = CalendarConnection.objects.create(user=other_user, access_token="x")
        source = CalendarSource.objects.create(
            user=other_user, connection=connection, external_id="c", name="c"
        )
        assert (
            auth_client.patch(
                f"/api/v1/integrations/calendar/sources/{source.id}", {"included": True}
            ).status_code
            == 404
        )
        assert auth_client.get("/api/v1/integrations/calendar/sources").status_code == 404

    def test_manual_sync_is_queued(self, auth_client, fake):
        connect(auth_client)
        assert auth_client.post("/api/v1/integrations/calendar/sync").status_code == 202


def test_r12_sources_count_the_events_of_this_week(auth_client, user):
    from core.periods import week_start
    from core.time import local_midnight, local_today

    connection = CalendarConnection.objects.create(user=user, access_token="x")
    source = CalendarSource.objects.create(
        user=user, connection=connection, external_id="c", name="Work", included=True
    )
    hidden = CalendarSource.objects.create(
        user=user, connection=connection, external_id="h", name="Hidden", included=False
    )
    active = CalendarEventSeries.objects.create(
        user=user, source=source, external_id="a", title="A"
    )
    gone = CalendarEventSeries.objects.create(
        user=user, source=source, external_id="g", title="G", is_active=False
    )
    other = CalendarEventSeries.objects.create(user=user, source=hidden, external_id="o", title="O")
    begin = local_midnight(user, week_start(local_today(user), user.week_start_day))

    def instance(series, key, start, **extra):
        CalendarEventInstance.objects.create(
            user=user,
            series=series,
            external_id=key,
            start_at=start,
            end_at=start + timedelta(hours=1),
            **extra,
        )

    instance(active, "1", begin + timedelta(hours=9))
    instance(active, "2", begin + timedelta(days=6, hours=9))
    instance(active, "3", begin - timedelta(minutes=30))  # overlaps the first minutes
    instance(active, "4", begin + timedelta(days=7, hours=1))  # next week
    instance(active, "5", begin + timedelta(days=1), status="cancelled")
    instance(gone, "6", begin + timedelta(days=2))
    instance(other, "7", begin + timedelta(days=2))
    listing = auth_client.get("/api/v1/integrations/calendar/sources").json()["results"]
    counts = {row["name"]: row["events_this_week"] for row in listing}
    assert counts == {"Work": 3, "Hidden": 0}


def test_an_all_day_event_starts_at_the_users_local_midnight(user):
    from datetime import date

    from core.time import local_midnight
    from integrations.services.sync import _instant

    user.timezone = "America/Bogota"
    starts, all_day = _instant(user, {"date": "2026-12-21"})
    assert all_day is True
    assert starts == local_midnight(user, date(2026, 12, 21))
    assert starts == datetime(2026, 12, 21, 5, 0, tzinfo=UTC)
