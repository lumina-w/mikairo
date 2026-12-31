"""The years with a vision, for the menu that changes the year (flow 26)."""

import pytest

from accounts.tests.factories import UserFactory
from vision.models import Vision
from vision.tests.test_vision_api import API

pytestmark = pytest.mark.django_db


def test_newest_first(auth_client, user):
    assert auth_client.get(f"{API}/visions").json() == {"years": []}
    for year in (2025, 2027, 2026):
        Vision.objects.create(user=user, year=year)
    response = auth_client.get(f"{API}/visions")
    assert (response.status_code, response.json()) == (200, {"years": [2027, 2026, 2025]})


def test_only_their_own(auth_client, user):
    Vision.objects.create(user=UserFactory(), year=2026)
    assert auth_client.get(f"{API}/visions").json() == {"years": []}


def test_anonymous(api_client):
    assert api_client.get(f"{API}/visions").status_code in (401, 403)
