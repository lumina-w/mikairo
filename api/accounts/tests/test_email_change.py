"""Flow 04: changing the account email with a confirmation of the new address."""

from datetime import timedelta

import pytest
from allauth.account.models import EmailAddress
from django.core import mail
from django.test import Client
from django.utils import timezone

from accounts.models import EmailChange
from accounts.services.email_change import purge_expired_email_changes
from conftest import AUTH, PASSWORD, email_key, login
from core.models import AuditAction, AuditLog

pytestmark = pytest.mark.django_db
URL = "/api/v1/me/email-change"
NEW = "new.address@example.com"


@pytest.fixture
def fresh(user) -> Client:
    """Signed in and just reauthenticated."""
    client = Client()
    client.force_login(user)
    response = client.post(
        f"{AUTH}/auth/reauthenticate", {"password": PASSWORD}, content_type="application/json"
    )
    assert response.status_code == 200
    return client


def ask(client, email=NEW):
    return client.post(URL, {"email": email}, content_type="application/json")


def confirm(client, key):
    return client.post(f"{URL}/confirm", {"key": key}, content_type="application/json")


def key() -> str:
    return email_key(r"/confirm-email\?key=")


def test_needs_a_recent_reauthentication(auth_client):
    response = auth_client.post(URL, {"email": NEW}, format="json")
    assert (response.status_code, response.json()["code"]) == (401, "reauthentication_required")
    assert not mail.outbox


def test_the_account_keeps_its_email_until_the_link_is_confirmed(fresh, user):
    old = user.email
    response = ask(fresh, " New.Address@Example.com ".strip())
    assert response.status_code == 202
    assert (response.json()["email"], response.json()["pending_email"]) == (old, NEW)
    assert mail.outbox[-1].to == [NEW]
    # The unconfirmed address opens nothing: no sign-in and no password reset.
    assert login(Client(), NEW).status_code == 400
    sent = len(mail.outbox)
    Client().post(f"{AUTH}/auth/password/request", {"email": NEW}, content_type="application/json")
    assert len(mail.outbox) == sent


def test_confirming_moves_the_account_and_tells_the_previous_address(fresh, user):
    old = user.email
    ask(fresh)
    link = key()
    response = confirm(fresh, link)
    assert response.status_code == 200
    body = response.json()
    assert (body["email"], body["pending_email"], body["email_verified"]) == (NEW, None, True)
    assert mail.outbox[-1].to == [old]
    assert NEW in mail.outbox[-1].body
    assert list(
        EmailAddress.objects.filter(user=user).values_list("email", "primary", "verified")
    ) == [(NEW, True, True)]
    assert AuditLog.objects.filter(user=user, action=AuditAction.EMAIL_CHANGE).count() == 1
    assert login(Client(), NEW).status_code == 200
    assert login(Client(), old).status_code == 400
    # Single use.
    assert confirm(fresh, link).status_code == 410


def test_only_the_owner_confirms(fresh, user, other_user):
    ask(fresh)
    link = key()
    stranger = Client()
    assert confirm(stranger, link).status_code == 401
    stranger.force_login(other_user)
    response = confirm(stranger, link)
    assert (response.status_code, response.json()["code"]) == (410, "email_change_unavailable")
    user.refresh_from_db()
    assert user.email != NEW


def test_a_new_request_replaces_the_link_and_cancelling_drops_it(fresh):
    ask(fresh)
    first = key()
    ask(fresh, "second@example.com")
    second = key()
    assert confirm(fresh, first).status_code == 410
    assert fresh.delete(URL).json()["pending_email"] is None
    assert fresh.delete(URL).status_code == 200
    assert confirm(fresh, second).status_code == 410


def test_an_expired_link_does_not_work_and_is_purged(fresh):
    ask(fresh)
    EmailChange.objects.update(expires_at=timezone.now() - timedelta(minutes=1))
    assert fresh.get("/api/v1/me").json()["pending_email"] is None
    assert confirm(fresh, key()).status_code == 410
    assert purge_expired_email_changes() == 1


def test_a_registered_address_is_not_revealed(fresh, other_user):
    response = ask(fresh, other_user.email)
    assert response.status_code == 202
    assert response.json()["pending_email"] == other_user.email
    assert mail.outbox[-1].to == [other_user.email]
    assert "confirm-email" not in mail.outbox[-1].body


def test_an_address_registered_meanwhile_is_refused(fresh, user, other_user):
    ask(fresh)
    other_user.email = NEW
    other_user.save()
    assert confirm(fresh, key()).status_code == 410
    user.refresh_from_db()
    assert user.email != NEW


def test_the_current_address_is_refused(fresh, user):
    response = ask(fresh, user.email.upper())
    assert response.status_code == 400
    assert response.json()["errors"]["email"][0]["code"] == "unchanged"


def test_the_email_endpoint_of_allauth_is_off(fresh):
    for method in ("get", "post", "patch", "put", "delete"):
        assert getattr(fresh, method)(f"{AUTH}/account/email").status_code == 404
