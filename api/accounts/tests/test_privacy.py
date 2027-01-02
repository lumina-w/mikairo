"""Flow 05: account privacy (export, sensitive data consent, policy renewal)."""

import io
import json
import uuid
import zipfile
from datetime import UTC, datetime, timedelta

import pytest
from django.utils import timezone

from accounts.models import ConsentEvent, ConsentKind, DataExport, ExportStatus
from accounts.services.export import request_export
from accounts.services.exports_cleanup import purge_expired_exports
from core.enums import NotificationType
from core.time import local_today
from gamification.models import GoalLock
from habits.models import HabitArchivedRange
from integrations.models import (
    CalendarConnection,
    CalendarEventInstance,
    CalendarEventSeries,
    CalendarSource,
)
from notifications.models import Notification
from tracking.models import HabitLog
from tracking.tests.helpers import make_habit, subcategory

pytestmark = pytest.mark.django_db
KEY = {"HTTP_IDEMPOTENCY_KEY": "privacy-key-0001"}
ANY_ID = "3f2e1d0c-9b8a-4765-8432-10fedcba9876"


def withdraw(client):
    response = client.patch("/api/v1/me", {"sensitive_data_consent": False}, format="json")
    assert response.status_code == 200
    return response


def export_archive(client) -> tuple[zipfile.ZipFile, dict]:
    response = client.post("/api/v1/me/export", **KEY)
    download = client.get(f"/api/v1/me/exports/{response.json()['id']}")
    archive = zipfile.ZipFile(io.BytesIO(b"".join(download.streaming_content)))
    return archive, json.loads(archive.read("data.json"))


class TestPolicyRenewal:
    def test_me_says_whether_the_accepted_version_is_current(self, auth_client, settings):
        body = auth_client.get("/api/v1/me").json()
        assert (body["privacy_policy_version"], body["privacy_policy_current"]) == ("1", True)
        settings.PRIVACY_POLICY_VERSION = "2"
        assert auth_client.get("/api/v1/me").json()["privacy_policy_current"] is False

    def test_accepting_the_version_in_force_stores_it_with_a_consent_event(
        self, auth_client, user, settings
    ):
        settings.PRIVACY_POLICY_VERSION = "2"
        response = auth_client.post(
            "/api/v1/me/privacy-acceptance", {"version": "2"}, format="json"
        )
        assert response.status_code == 200
        assert response.json()["privacy_policy_current"] is True
        user.refresh_from_db()
        assert user.privacy_policy_version == "2"
        event = ConsentEvent.objects.get(user=user)
        assert (event.kind, event.given, event.policy_version) == (
            ConsentKind.PRIVACY_POLICY,
            True,
            "2",
        )

    def test_a_stale_version_is_refused(self, auth_client, user, settings):
        settings.PRIVACY_POLICY_VERSION = "2"
        response = auth_client.post(
            "/api/v1/me/privacy-acceptance", {"version": "1"}, format="json"
        )
        assert response.status_code == 400
        assert response.json()["errors"]["version"][0]["code"] == "not_current"
        assert not ConsentEvent.objects.filter(user=user).exists()

    def test_accepting_again_writes_nothing(self, auth_client, user):
        response = auth_client.post(
            "/api/v1/me/privacy-acceptance", {"version": "1"}, format="json"
        )
        assert response.status_code == 200
        assert not ConsentEvent.objects.filter(user=user).exists()

    def test_requires_a_session(self, api_client):
        response = api_client.post("/api/v1/me/privacy-acceptance", {"version": "1"}, format="json")
        assert response.status_code == 401


class TestSensitiveConsent:
    @pytest.mark.parametrize(
        ("method", "path"),
        [
            ("post", "/api/v1/habits"),
            ("patch", f"/api/v1/habits/{ANY_ID}"),
            ("post", "/api/v1/logs"),
            ("patch", f"/api/v1/logs/{ANY_ID}"),
            ("post", "/api/v1/stopwatch-runs"),
            ("patch", f"/api/v1/stopwatch-runs/{ANY_ID}"),
            ("post", f"/api/v1/stopwatch-runs/{ANY_ID}/stop"),
            ("post", "/api/v1/focus/sessions"),
            ("patch", f"/api/v1/focus/sessions/{ANY_ID}"),
            ("post", f"/api/v1/habits/{ANY_ID}/backlog/stages"),
            ("patch", f"/api/v1/backlog-stages/{ANY_ID}"),
            ("post", f"/api/v1/habits/{ANY_ID}/backlog/items"),
            ("patch", f"/api/v1/backlog-items/{ANY_ID}"),
            ("put", f"/api/v1/habits/{ANY_ID}/backlog/order"),
            ("post", "/api/v1/goals"),
            ("patch", f"/api/v1/goals/{ANY_ID}"),
            ("post", f"/api/v1/goals/{ANY_ID}/metrics"),
            ("patch", f"/api/v1/goal-metrics/{ANY_ID}"),
            ("post", f"/api/v1/goals/{ANY_ID}/tasks"),
            ("post", f"/api/v1/checkpoints/{ANY_ID}/tasks"),
            ("patch", f"/api/v1/tasks/{ANY_ID}"),
            ("put", f"/api/v1/goals/{ANY_ID}/routine"),
            ("post", f"/api/v1/checkpoints/{ANY_ID}/routine/copy"),
            ("post", f"/api/v1/objectives/{ANY_ID}/savings-plans"),
            ("put", f"/api/v1/objectives/{ANY_ID}/reviews/1"),
            ("post", f"/api/v1/objectives/{ANY_ID}/move"),
            ("post", f"/api/v1/savings-plans/{ANY_ID}/movements"),
            ("post", f"/api/v1/goal-metrics/{ANY_ID}/readings"),
        ],
    )
    def test_each_sensitive_write_is_refused_while_withdrawn(self, auth_client, method, path):
        withdraw(auth_client)
        response = getattr(auth_client, method)(
            path, {}, format="json", HTTP_IDEMPOTENCY_KEY=uuid.uuid4().hex
        )
        assert response.status_code == 422, response.json()
        assert response.json()["code"] == "sensitive_consent_required"

    def test_reads_and_deletes_keep_working(self, auth_client, user):
        habit = make_habit(user, local_today(user) - timedelta(days=2))
        withdraw(auth_client)
        assert auth_client.get("/api/v1/habits").status_code == 200
        assert auth_client.get("/api/v1/today").status_code == 200
        assert auth_client.delete(f"/api/v1/habits/{habit.id}").status_code == 204

    def test_giving_it_again_lets_writes_through_and_each_change_is_an_event(
        self, auth_client, user
    ):
        habit = make_habit(user, local_today(user) - timedelta(days=2))
        withdraw(auth_client)
        auth_client.patch("/api/v1/me", {"sensitive_data_consent": True}, format="json")
        now = datetime.now(UTC).isoformat()
        response = auth_client.post(
            "/api/v1/logs",
            {
                "id": str(uuid.uuid4()),
                "habit": str(habit.id),
                "local_date": str(local_today(user)),
                "value": 1,
                "source": "manual",
                "client_created_at": now,
                "updated_at": now,
            },
            format="json",
        )
        assert response.status_code == 201
        events = list(
            ConsentEvent.objects.filter(user=user, kind=ConsentKind.SENSITIVE_DATA).values_list(
                "given", flat=True
            )
        )
        assert events == [False, True]

    def test_withdrawing_deletes_nothing(self, auth_client, user):
        habit = make_habit(user, local_today(user) - timedelta(days=2))
        withdraw(auth_client)
        habit.refresh_from_db()
        assert habit.deleted_at is None

    def test_sync_push_rejects_writes_but_applies_deletions(self, auth_client, user):
        habit = make_habit(user, local_today(user) - timedelta(days=2))
        stamp = datetime.now(UTC)
        log = HabitLog.objects.create(
            id=uuid.uuid4(),
            user=user,
            habit=habit,
            local_date=local_today(user),
            value=1,
            source="manual",
            client_created_at=stamp,
            updated_at=stamp,
        )
        withdraw(auth_client)
        later = (stamp + timedelta(minutes=1)).isoformat()
        upsert = {
            "entity": "habit_log",
            "op": "upsert",
            "data": {
                "id": str(uuid.uuid4()),
                "habit": str(habit.id),
                "local_date": str(local_today(user) - timedelta(days=1)),
                "value": 1,
                "source": "manual",
                "client_created_at": later,
                "updated_at": later,
            },
        }
        delete = {
            "entity": "habit_log",
            "op": "delete",
            "data": {"id": str(log.id), "updated_at": later},
        }
        response = auth_client.post(
            "/api/v1/sync/push",
            {"device_id": "d-1", "operations": [upsert, delete]},
            format="json",
            HTTP_IDEMPOTENCY_KEY=uuid.uuid4().hex,
        )
        results = response.json()["results"]
        assert (results[0]["status"], results[0]["code"]) == (
            "rejected",
            "sensitive_consent_required",
        )
        assert results[1]["status"] == "applied"

    def test_export_and_deletion_stay_available(self, auth_client):
        withdraw(auth_client)
        assert auth_client.post("/api/v1/me/export", **KEY).status_code == 202


class TestSignupConsents:
    def test_sign_up_writes_both_consent_events(self, client):
        from conftest import AUTH, PASSWORD

        client.post(
            f"{AUTH}/auth/signup",
            {
                "email": "nueva@example.com",
                "password": PASSWORD,
                "privacy_policy_version": "1",
                "accept_privacy_policy": True,
                "sensitive_data_consent": True,
            },
            content_type="application/json",
        )
        kinds = set(
            ConsentEvent.objects.filter(user__email="nueva@example.com").values_list(
                "kind", "given", "policy_version"
            )
        )
        assert kinds == {
            (ConsentKind.PRIVACY_POLICY, True, "1"),
            (ConsentKind.SENSITIVE_DATA, True, ""),
        }


class TestExport:
    def test_a_pending_export_answers_again_without_a_second_job(self, user):
        first, created = request_export(user)
        DataExport.objects.filter(id=first.id).update(status=ExportStatus.PENDING)
        second, created_again = request_export(user)
        assert (created, created_again) == (True, False)
        assert second.id == first.id
        assert DataExport.objects.filter(user=user).count() == 1

    def test_the_endpoint_answers_200_for_the_pending_one(self, auth_client, user):
        pending = DataExport.objects.create(user=user)
        response = auth_client.post("/api/v1/me/export", **KEY)
        assert response.status_code == 200
        assert response.json()["id"] == str(pending.id)

    def test_a_stale_pending_export_is_replaced(self, user):
        stale = DataExport.objects.create(user=user)
        DataExport.objects.filter(id=stale.id).update(
            created_at=timezone.now() - timedelta(hours=2)
        )
        export, created = request_export(user)
        assert created and export.id != stale.id
        stale.refresh_from_db()
        assert stale.status == ExportStatus.FAILED

    def test_ready_writes_a_notice_that_goes_when_the_export_expires(self, auth_client, user):
        response = auth_client.post("/api/v1/me/export", **KEY)
        export_id = response.json()["id"]
        notice = Notification.objects.get(user=user, type=NotificationType.EXPORT_READY)
        assert notice.payload["export_id"] == export_id
        assert notice.payload["expires_at"]
        DataExport.objects.filter(id=export_id).update(
            expires_at=timezone.now() - timedelta(minutes=1)
        )
        purge_expired_exports()
        assert not Notification.objects.filter(id=notice.id).exists()

    def test_every_new_section_is_present_and_no_secret_leaks(self, auth_client, user):
        habit = make_habit(user, local_today(user) - timedelta(days=10))
        HabitArchivedRange.objects.create(
            user=user, habit=habit, starts_on=local_today(user) - timedelta(days=5)
        )
        connection = CalendarConnection.objects.create(
            user=user,
            account_email="ana@example.com",
            access_token="secret-access-token",
            refresh_token="secret-refresh-token",
        )
        source = CalendarSource.objects.create(
            user=user,
            connection=connection,
            external_id="primary",
            name="Ana",
            sync_token="secret-sync-token",
        )
        series = CalendarEventSeries.objects.create(
            user=user, source=source, external_id="s-1", title="Gym"
        )
        CalendarEventInstance.objects.create(
            user=user,
            series=series,
            external_id="i-1",
            title="Gym",
            start_at=timezone.now(),
            end_at=timezone.now() + timedelta(hours=1),
        )
        auth_client.patch("/api/v1/me", {"week_start_day": 6}, format="json")
        withdraw(auth_client)

        archive, data = export_archive(auth_client)
        for section in (
            "habit_rule_versions",
            "habit_horizons",
            "habit_archived_ranges",
            "week_starts",
            "calendar_connections",
            "calendars",
            "calendar_event_series",
            "calendar_events",
            "consent_events",
        ):
            assert data[section], section
            assert f"{section}.csv" in archive.namelist()
        assert {"goal_locks", "habit_calendar_days", "habit_lost_blocks"} <= data.keys()
        everything = b"".join(archive.read(name) for name in archive.namelist())
        for secret in (b"secret-access-token", b"secret-refresh-token", b"secret-sync-token"):
            assert secret not in everything
        assert b"pbkdf2" not in everything and user.password.encode() not in everything
        assert data["consent_events"][-1]["given"] is False

    def test_goal_locks_are_exported(self, user):
        from gamification.services.coins import export_goal_locks
        from goals.tests.helpers import make_goal

        goal = make_goal(user, subcategory())
        GoalLock.objects.create(user=user, horizon="monthly", goal=goal, uncovered_amount=40)
        rows = export_goal_locks(user)
        assert rows[0]["uncovered_amount"] == 40 and rows[0]["goal"] == str(goal.id)
