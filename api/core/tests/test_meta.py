import pytest

pytestmark = pytest.mark.django_db


def test_health_is_public_and_minimal(api_client, django_assert_num_queries):
    with django_assert_num_queries(0):
        response = api_client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_enums_are_public_and_cacheable(api_client):
    response = api_client.get("/api/v1/meta/enums")
    assert response.status_code == 200
    body = response.json()
    assert body["units"] == [
        "yes_no",
        "times",
        "minutes",
        "milliliters",
        "grams",
        "steps",
        "meters",
        "pages",
        "words",
        "kilocalories",
        "money",
    ]
    assert body["frequencies"] == ["daily", "weekly", "biweekly", "monthly", "quarterly"]
    assert body["currencies"] == ["cop", "usd"]
    assert body["moments"] == ["morning", "afternoon", "evening"]
    assert body["milestone_thresholds"] == {
        "days": [7, 14, 30, 90, 180, 365],
        "weeks": [4, 12, 26, 52],
        "months": [3, 6, 12],
    }
    assert body["gamification"] == {
        "habit_coins": {
            "daily": {"minimum": 2, "partial": 4, "target": 6, "failed": -4},
            "weekly": {"minimum": 6, "partial": 12, "target": 18, "failed": -12},
            "biweekly": {"minimum": 12, "partial": 24, "target": 36, "failed": -24},
            "monthly": {"minimum": 24, "partial": 48, "target": 72, "failed": -48},
            "quarterly": {"minimum": 72, "partial": 144, "target": 216, "failed": -144},
        },
        "horizon_bonus_coins": 100,
        "streak_freeze_price": 100,
        "streak_freeze_window_hours": 48,
        "streak_freeze_max_available": 3,
    }
    assert "category_colors" not in body
    assert (body["limits"]["habit_title_max"], body["limits"]["reminders_per_habit_max"]) == (
        60,
        10,
    )
    assert body["privacy_policy_version"] == "1"
    assert response["Cache-Control"] == "public, max-age=3600"


def test_enums_serve_the_guide_and_legal_links_per_locale(api_client, settings):
    settings.PRODUCT_SITE_URL = "https://site.test/"
    settings.CATALOG_DOCS_URL = "https://docs.test"
    settings.SUPPORT_EMAIL = "help@site.test"

    body = api_client.get("/api/v1/meta/enums").json()

    assert body["links"] == {
        "es": {
            "guide": "https://docs.test/es/",
            "terms": "https://site.test/terminos",
            "privacy": "https://site.test/privacidad",
            "data_protection": "https://site.test/habeas-data",
        },
        "en": {
            "guide": "https://docs.test/en/",
            "terms": "https://site.test/en/terms",
            "privacy": "https://site.test/en/privacy",
            "data_protection": "https://site.test/en/data-protection",
        },
    }
    assert body["support_email"] == "help@site.test"
