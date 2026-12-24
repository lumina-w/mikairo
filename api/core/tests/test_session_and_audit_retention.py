"""SR-4 absolute session lifetime and SR-13 audit retention."""

import time
from datetime import timedelta

import pytest
from django.utils import timezone

from conftest import login
from core.audit import purge_old_audit_logs
from core.middleware import SESSION_STARTED_AT
from core.models import AuditAction, AuditLog

pytestmark = pytest.mark.django_db


def _age_session(client, seconds: int) -> None:
    session = client.session
    session[SESSION_STARTED_AT] = int(time.time()) - seconds
    session.save()


def test_an_active_session_ends_after_the_absolute_lifetime(auth_client, settings):
    assert auth_client.get("/api/v1/me").status_code == 200
    _age_session(auth_client, settings.SESSION_ABSOLUTE_AGE + 60)
    assert auth_client.get("/api/v1/me").status_code in (401, 403)


def test_a_session_inside_the_lifetime_keeps_working(auth_client, settings):
    _age_session(auth_client, settings.SESSION_ABSOLUTE_AGE - 60)
    assert auth_client.get("/api/v1/me").status_code == 200


def test_login_stamps_the_session(api_client, user):
    before = int(time.time())
    assert login(api_client, user.email).status_code == 200
    assert api_client.session[SESSION_STARTED_AT] >= before


def test_audit_rows_past_retention_are_purged(user, settings):
    old = AuditLog.objects.create(user=user, action=AuditAction.LOGIN)
    AuditLog.objects.filter(id=old.id).update(
        created_at=timezone.now() - timedelta(days=settings.AUDIT_LOG_RETENTION_DAYS + 1)
    )
    recent = AuditLog.objects.create(user=user, action=AuditAction.LOGIN)
    assert purge_old_audit_logs() >= 1
    assert not AuditLog.objects.filter(id=old.id).exists()
    assert AuditLog.objects.filter(id=recent.id).exists()
