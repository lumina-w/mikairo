"""The preset every focus session starts with (flow 16), stored in PATCH /me."""

import uuid

import pytest

from accounts.services.export import export_profile
from focus.models import FocusPreset

pytestmark = pytest.mark.django_db


def preset_of(user, name="Deep"):
    return FocusPreset.objects.create(
        user=user, name=name, work_minutes=90, break_minutes=15, cycles=1
    )


def save(client, value):
    return client.patch("/api/v1/me", {"default_focus_preset": value}, format="json")


def test_requires_a_session(api_client):
    assert save(api_client, None).status_code == 401


def test_starts_empty_and_takes_a_built_in_preset(auth_client, user):
    assert auth_client.get("/api/v1/me").json()["default_focus_preset"] is None
    built_in = FocusPreset.objects.get(user=None, name="50/10")
    response = save(auth_client, str(built_in.id))
    assert response.status_code == 200
    assert response.json()["default_focus_preset"] == str(built_in.id)
    user.refresh_from_db()
    assert user.default_focus_preset_id == built_in.id
    assert export_profile(user)[0]["default_focus_preset_id"] == built_in.id


def test_takes_an_own_preset_and_null_clears_it(auth_client, user):
    own = preset_of(user)
    assert save(auth_client, str(own.id)).json()["default_focus_preset"] == str(own.id)
    assert save(auth_client, None).json()["default_focus_preset"] is None


def test_deleting_the_preset_clears_the_default(auth_client, user):
    own = preset_of(user)
    save(auth_client, str(own.id))
    assert auth_client.delete(f"/api/v1/focus/presets/{own.id}").status_code == 204
    assert auth_client.get("/api/v1/me").json()["default_focus_preset"] is None


def test_refuses_an_unknown_preset_and_the_one_of_another_user(auth_client, user, other_user):
    for value in (uuid.uuid4(), preset_of(other_user).id):
        response = save(auth_client, str(value))
        assert response.status_code == 400
        error = response.json()["errors"]["default_focus_preset"][0]
        assert error["code"] == "does_not_exist"
    user.refresh_from_db()
    assert user.default_focus_preset_id is None


def test_refuses_what_is_not_an_id(auth_client):
    response = save(auth_client, "50/10")
    assert response.status_code == 400
    assert "default_focus_preset" in response.json()["errors"]
