"""Celery entrypoints scheduled by beat (config/settings/base.py)."""

from unittest import mock

import pytest

from accounts.tasks import purge_deleted_accounts
from core import registry
from core.tasks import cleanup_expired
from integrations.models import CalendarConnection, CalendarStatus
from integrations.tasks import enqueue_calendar_syncs, sync_calendar_connection

pytestmark = pytest.mark.django_db


def test_cleanup_survives_a_failing_cleaner():
    def broken() -> int:
        raise RuntimeError("boom")

    def one() -> int:
        return 1

    with mock.patch.object(registry, "_cleaners", [broken, one]):
        assert cleanup_expired() >= 1


def test_purge_deleted_accounts_runs_with_nothing_due():
    assert purge_deleted_accounts() == 0


def test_enqueue_calendar_syncs_only_queues_active_connections(user, other_user):
    active = CalendarConnection.objects.create(user=user, access_token="x")
    CalendarConnection.objects.create(
        user=other_user, access_token="y", status=CalendarStatus.REVOKED
    )
    with mock.patch.object(sync_calendar_connection, "delay") as delay:
        assert enqueue_calendar_syncs() == 1
    delay.assert_called_once_with(str(active.id))


def test_a_vanished_connection_is_skipped():
    assert sync_calendar_connection("00000000-0000-0000-0000-000000000000") is False
