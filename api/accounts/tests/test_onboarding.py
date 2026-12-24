"""Flow 03: birth date (R31), onboarding answers and completion."""

import io
import json
import zipfile
from datetime import date, datetime
from zoneinfo import ZoneInfo

import pytest
from django.utils import timezone

from accounts.models import OnboardingAnswers
from accounts.services.onboarding import age_on
from categories.models import LifeArea
from core.enums import LifeAreaKey
from tracking.tests.helpers import TODAY, make_habit

pytestmark = pytest.mark.django_db
ME = "/api/v1/me"
ANSWERS = "/api/v1/me/onboarding-answers"
FULL_ANSWERS = {
    "intent": "both",
    "focus_areas": ["health", "money"],
    "experience_level": 4,
    "main_obstacle": "forgetting",
    "daily_minutes": "15",
    "current_tracking": "none",
}


def ready_to_complete(user):
    """Every onboarding requirement in place."""
    user.birth_date = date(1990, 5, 1)
    user.save(update_fields=["birth_date"])
    OnboardingAnswers.objects.update_or_create(
        user=user,
        defaults={
            "intent": "both",
            "focus_area_keys": ["health"],
            "experience_level": 4,
            "main_obstacle": "time",
            "daily_minutes": "15",
            "current_tracking": "paper",
        },
    )
    make_habit(user, TODAY)


def patch(client, url, data):
    return client.patch(url, data, format="json")


def freeze(monkeypatch, instant):
    monkeypatch.setattr(timezone, "now", lambda: instant)


class TestBirthDate:
    def test_age_on(self):
        assert age_on(date(2000, 3, 10), date(2018, 3, 9)) == 17
        assert age_on(date(2000, 3, 10), date(2018, 3, 10)) == 18
        assert age_on(date(2000, 2, 29), date(2018, 2, 28)) == 17
        assert age_on(date(2000, 2, 29), date(2018, 3, 1)) == 18

    def test_r31_eighteen_today_is_accepted(self, auth_client, user, monkeypatch):
        freeze(monkeypatch, datetime(2026, 12, 18, 15, tzinfo=ZoneInfo("UTC")))
        response = patch(auth_client, ME, {"birth_date": "2008-12-18"})
        assert response.status_code == 200
        assert response.json()["birth_date"] == "2008-12-18"

    def test_r31_one_day_short_is_refused_and_not_stored(self, auth_client, user, monkeypatch):
        freeze(monkeypatch, datetime(2026, 12, 18, 15, tzinfo=ZoneInfo("UTC")))
        response = patch(auth_client, ME, {"birth_date": "2008-12-19", "display_name": "Ana"})
        assert response.status_code == 422
        assert response.json()["code"] == "age_below_minimum"
        user.refresh_from_db()
        assert user.birth_date is None
        assert user.display_name != "Ana"

    def test_r31_uses_the_users_timezone(self, auth_client, user, monkeypatch):
        # 02:00 UTC on the 19th is still the 18th in Bogota.
        freeze(monkeypatch, datetime(2026, 12, 19, 2, tzinfo=ZoneInfo("UTC")))
        refused = patch(auth_client, ME, {"timezone": "America/Bogota", "birth_date": "2008-12-19"})
        assert refused.status_code == 422
        accepted = patch(auth_client, ME, {"timezone": "UTC", "birth_date": "2008-12-19"})
        assert accepted.status_code == 200

    @pytest.mark.parametrize("value", ["2999-01-01", "1899-12-31", "18-12-1990", None])
    def test_invalid_dates_are_refused(self, auth_client, value):
        response = patch(auth_client, ME, {"birth_date": value})
        assert response.status_code == 400
        assert "birth_date" in response.json()["errors"]

    def test_me_shows_null_until_set(self, auth_client):
        assert auth_client.get(ME).json()["birth_date"] is None


class TestAnswers:
    def test_requires_a_session(self, api_client):
        assert api_client.get(ANSWERS).status_code == 401
        assert api_client.patch(ANSWERS, {}, format="json").status_code == 401

    def test_all_null_before_the_first_answer(self, auth_client, user):
        body = auth_client.get(ANSWERS).json()
        assert body == dict.fromkeys([*FULL_ANSWERS, "updated_at"])
        assert not OnboardingAnswers.objects.filter(user=user).exists()

    def test_each_step_saves_its_answer(self, auth_client, user):
        for name, value in FULL_ANSWERS.items():
            response = patch(auth_client, ANSWERS, {name: value})
            assert response.status_code == 200
            assert response.json()[name] == value
        body = auth_client.get(ANSWERS).json()
        assert {k: body[k] for k in FULL_ANSWERS} == FULL_ANSWERS
        assert body["updated_at"] is not None
        assert user.onboarding_answers.is_complete()

    def test_an_answer_can_change(self, auth_client):
        patch(auth_client, ANSWERS, {"focus_areas": ["work"]})
        response = patch(auth_client, ANSWERS, {"focus_areas": ["home", "leisure", "purpose"]})
        assert response.json()["focus_areas"] == ["home", "leisure", "purpose"]

    @pytest.mark.parametrize(
        "data",
        [
            {"focus_areas": []},
            {"focus_areas": ["health", "work", "money", "home"]},
            {"focus_areas": ["health", "health"]},
            {"focus_areas": ["sports"]},
            {"focus_areas": None},
            {"intent": "maybe"},
            {"intent": None},
            {"experience_level": 0},
            {"experience_level": 11},
            {"main_obstacle": "money"},
            {"daily_minutes": "45"},
            {"current_tracking": "excel"},
        ],
    )
    def test_invalid_answers_are_refused(self, auth_client, user, data):
        response = patch(auth_client, ANSWERS, data)
        assert response.status_code == 400
        assert {key.split(".")[0] for key in response.json()["errors"]} == set(data)
        assert not OnboardingAnswers.objects.filter(user=user).exists()

    def test_answers_are_scoped_to_their_owner(self, auth_client, other_user):
        OnboardingAnswers.objects.create(user=other_user, intent="quit")
        assert auth_client.get(ANSWERS).json()["intent"] is None
        patch(auth_client, ANSWERS, {"intent": "build"})
        assert OnboardingAnswers.objects.get(user=other_user).intent == "quit"

    def test_area_keys_match_the_seeded_tree(self):
        assert set(LifeArea.objects.values_list("key", flat=True)) == set(LifeAreaKey.values)


class TestCompletion:
    def test_lists_everything_missing(self, auth_client, user):
        user.set_unusable_password()
        user.save()
        auth_client.force_login(user)
        response = patch(auth_client, ME, {"onboarding_completed": True})
        assert response.status_code == 422
        body = response.json()
        assert body["code"] == "onboarding_incomplete"
        assert body["missing"] == ["birth_date", "password", "answers", "habit"]
        user.refresh_from_db()
        assert user.onboarding_completed_at is None

    @pytest.mark.parametrize("gap", ["birth_date", "answers", "habit"])
    def test_each_gap_blocks_completion(self, auth_client, user, gap):
        ready_to_complete(user)
        if gap == "birth_date":
            user.birth_date = None
            user.save(update_fields=["birth_date"])
        elif gap == "answers":
            OnboardingAnswers.objects.filter(user=user).update(daily_minutes=None)
        else:
            user.habits.update(deleted_at=timezone.now())
        response = patch(auth_client, ME, {"onboarding_completed": True})
        assert response.status_code == 422
        assert response.json()["missing"] == [gap]

    def test_complete_data_finishes_the_onboarding(self, auth_client, user):
        ready_to_complete(user)
        response = patch(auth_client, ME, {"onboarding_completed": True})
        assert response.status_code == 200
        assert response.json()["onboarding_completed_at"] is not None

    def test_an_onboarded_account_is_not_checked_again(self, auth_client, user):
        user.onboarding_completed_at = timezone.now()
        user.save(update_fields=["onboarding_completed_at"])
        response = patch(auth_client, ME, {"onboarding_completed": True})
        assert response.status_code == 200


class TestLifeAreas:
    def test_lists_the_eight_areas_in_order(self, auth_client):
        response = auth_client.get("/api/v1/life-areas")
        assert response.status_code == 200
        body = response.json()
        assert [area["key"] for area in body] == list(LifeAreaKey.values)
        assert body[0] == {
            "key": "health",
            "name_es": "Salud",
            "name_en": "Health",
            "description_es": "Salud física, mental y emocional.",
            "description_en": "Physical, mental and emotional health.",
        }

    def test_requires_a_session(self, api_client):
        assert api_client.get("/api/v1/life-areas").status_code == 401


def test_export_has_the_birth_date_and_the_answers(auth_client, user):
    ready_to_complete(user)
    response = auth_client.post("/api/v1/me/export", HTTP_IDEMPOTENCY_KEY="export-key-0003")
    download = auth_client.get(f"/api/v1/me/exports/{response.json()['id']}")
    archive = zipfile.ZipFile(io.BytesIO(b"".join(download.streaming_content)))
    data = json.loads(archive.read("data.json"))
    assert data["profile"][0]["birth_date"] == "1990-05-01"
    assert data["onboarding_answers"][0]["intent"] == "both"
    assert "onboarding_answers.csv" in archive.namelist()
