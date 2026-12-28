"""What a new account takes from Google (flow 01): the name and the birth date."""

from datetime import date
from types import SimpleNamespace

import pytest
import requests
from allauth.account.models import EmailAddress
from allauth.socialaccount.adapter import get_adapter
from allauth.socialaccount.models import SocialAccount, SocialLogin, SocialToken

from accounts.models import User
from accounts.services.google_profile import google_name, pick_birth_date
from accounts.services.profile import update_profile
from conftest import AUTH

pytestmark = pytest.mark.django_db

EMAIL = "google.user@example.com"
SIGNUP = f"{AUTH}/auth/provider/signup"
BODY = {
    "display_name": "Typed Name",
    "locale": "es",
    "timezone": "America/Bogota",
    "privacy_policy_version": "1",
    "accept_privacy_policy": True,
    "sensitive_data_consent": True,
}


def birthday(year=1996, month=4, day=12, source="ACCOUNT", primary=True):
    value = {"month": month, "day": day, **({"year": year} if year else {})}
    return {"metadata": {"primary": primary, "source": {"type": source}}, "date": value}


@pytest.fixture(autouse=True)
def google(settings):
    settings.GOOGLE_OAUTH_BIRTHDAY_ENABLED = True
    settings.SOCIALACCOUNT_PROVIDERS = {
        "google": {
            **settings.SOCIALACCOUNT_PROVIDERS["google"],
            "APPS": [{"client_id": "test-client", "secret": "test-secret", "key": ""}],
        }
    }


def social_login(extra_data=None):
    login = SocialLogin(
        provider=get_adapter().get_provider(None, "google"),
        user=User(email=EMAIL),
        account=SocialAccount(
            provider="google",
            uid="1234567890",
            extra_data={"name": "Ana Google"} if extra_data is None else extra_data,
        ),
        email_addresses=[EmailAddress(email=EMAIL, verified=True, primary=True)],
    )
    login.state = {"process": "login"}
    login.token = SocialToken(token="secret-token")  # nosec B106 - test value
    return login


def people_api(monkeypatch, *, payload=None, status=200, error=None):
    """Answers the People API call; returns the calls it got."""
    calls = []

    class Session:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return None

        def get(self, url, **kwargs):
            calls.append((url, kwargs))
            if error:
                raise error
            return SimpleNamespace(ok=status < 400, status_code=status, json=lambda: payload)

    monkeypatch.setattr(
        "accounts.adapters.SocialAccountAdapter.get_requests_session", lambda _self: Session()
    )
    return calls


def google_returns(client, rf, login=None):
    """The callback up to the pending sign up, as allauth leaves it in the session."""
    login = login or social_login()
    get_adapter().pre_social_login(rf.get("/"), login)
    session = client.session
    session["socialaccount_sociallogin"] = login.serialize()
    session.save()
    return login


def complete(client, **overrides):
    return client.post(SIGNUP, {**BODY, **overrides}, content_type="application/json")


def test_name_and_birth_date_come_from_google(client, rf, monkeypatch):
    calls = people_api(monkeypatch, payload={"birthdays": [birthday()]})
    login = google_returns(client, rf)
    assert len(calls) == 1
    assert calls[0][1]["params"] == {"personFields": "birthdays"}
    assert login.token is None
    assert "secret-token" not in str(client.session["socialaccount_sociallogin"])

    pending = client.get(SIGNUP)
    assert pending.status_code == 200
    assert pending.json()["data"]["profile"] == {"display_name": "Ana Google", "email": EMAIL}

    assert complete(client, birth_date="1980-01-01").status_code == 200
    user = User.objects.get(email=EMAIL)
    assert user.display_name == "Ana Google"
    assert user.birth_date == date(1996, 4, 12)
    assert user.google_profile_fields == ["display_name", "birth_date"]
    assert "birth_date" not in SocialAccount.objects.get(user=user).extra_data
    assert client.get("/api/v1/me").json()["google_profile_fields"] == [
        "display_name",
        "birth_date",
    ]


@pytest.mark.parametrize(
    "answer",
    [
        {"payload": {}},
        {"payload": {"birthdays": [birthday(year=None)]}},
        {"payload": {"birthdays": [birthday(year=0)]}},
        {"payload": {"birthdays": [birthday(year=1850)]}},
        {"payload": {"birthdays": [birthday(year=2999)]}},
        {"payload": ["unexpected"]},
        {"status": 403, "payload": {"error": {}}},
        {"status": 503, "payload": None},
        {"error": requests.ConnectionError("down")},
        {"error": requests.Timeout("slow")},
    ],
    ids=[
        "no-birth-date",
        "no-year",
        "year-zero",
        "before-1900",
        "future",
        "bad-shape",
        "scope-refused",
        "api-down",
        "network",
        "timeout",
    ],
)
def test_a_missing_birth_date_never_blocks_the_sign_up(client, rf, monkeypatch, answer):
    people_api(monkeypatch, **answer)
    google_returns(client, rf)
    assert complete(client).status_code == 200
    user = User.objects.get(email=EMAIL)
    assert user.birth_date is None
    assert user.google_profile_fields == ["display_name"]


def test_under_18_creates_nothing_and_keeps_nothing(client, rf, monkeypatch):
    people_api(monkeypatch, payload={"birthdays": [birthday(year=date.today().year - 10)]})
    google_returns(client, rf)
    response = complete(client)
    assert response.status_code == 400
    assert [error["code"] for error in response.json()["errors"]] == ["age_below_minimum"]
    assert not User.objects.filter(email=EMAIL).exists()
    assert "socialaccount_sociallogin" not in client.session


def test_an_invalid_form_keeps_the_pending_birth_date(client, rf, monkeypatch):
    people_api(monkeypatch, payload={"birthdays": [birthday()]})
    google_returns(client, rf)
    assert complete(client, accept_privacy_policy=False).status_code == 400
    assert complete(client).status_code == 200
    assert User.objects.get(email=EMAIL).birth_date == date(1996, 4, 12)


@pytest.mark.parametrize("extra_data", [{}, {"name": "   "}, {"name": None}])
def test_the_person_types_the_name_google_did_not_send(client, rf, monkeypatch, extra_data):
    people_api(monkeypatch, payload={})
    google_returns(client, rf, social_login(extra_data))
    assert client.get(SIGNUP).json()["data"]["profile"]["display_name"] == ""
    assert complete(client).status_code == 200
    user = User.objects.get(email=EMAIL)
    assert user.display_name == "Typed Name"
    assert user.google_profile_fields == []


def test_an_existing_account_that_links_google_keeps_its_data(rf, monkeypatch, user):
    calls = people_api(monkeypatch, payload={"birthdays": [birthday()]})
    login = social_login()
    login.user = user
    get_adapter().pre_social_login(rf.get("/"), login)
    assert calls == []
    assert "birth_date" not in login.account.extra_data


def test_no_call_while_the_scope_is_off(rf, monkeypatch, settings):
    settings.GOOGLE_OAUTH_BIRTHDAY_ENABLED = False
    calls = people_api(monkeypatch, payload={"birthdays": [birthday()]})
    login = social_login()
    get_adapter().pre_social_login(rf.get("/"), login)
    assert calls == []
    assert login.token is None


def test_the_account_date_wins_over_the_public_profile():
    payload = {
        "birthdays": [
            birthday(year=2000, source="PROFILE", primary=True),
            birthday(year=1996, source="ACCOUNT", primary=False),
        ]
    }
    assert pick_birth_date(payload) == date(1996, 4, 12)
    hidden_year = {"birthdays": [birthday(year=None), birthday(year=2000, source="PROFILE")]}
    assert pick_birth_date(hidden_year) == date(2000, 4, 12)


def test_a_long_google_name_is_cut_to_what_the_account_stores():
    assert google_name({"name": f"  {'a' * 90} "}) == "a" * 80


def test_a_field_changed_later_no_longer_comes_from_google(user):
    user.display_name = "Ana Google"
    user.google_profile_fields = ["display_name", "birth_date"]
    user.save()
    update_profile(user, {"display_name": "Ana Google"})
    assert user.google_profile_fields == ["display_name", "birth_date"]
    update_profile(user, {"display_name": "Anita"})
    user.refresh_from_db()
    assert user.google_profile_fields == ["birth_date"]
