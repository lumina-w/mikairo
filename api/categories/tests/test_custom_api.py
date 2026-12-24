import pytest
from django.utils import timezone

from categories.models import Label, Subcategory
from core.enums import MeasureUnit
from habits.models import Habit
from tracking.tests.helpers import TODAY, make_habit

pytestmark = pytest.mark.django_db
TREE = "/api/v1/life-areas/tree"
SUBCATEGORIES = "/api/v1/subcategories"
LABELS = "/api/v1/labels"


def create_subcategory(client, **data):
    body = {"category": "health.physical", "name": "Pilates", "polarity": "build", **data}
    return client.post(SUBCATEGORIES, body, format="json")


def create_label(client, **data):
    return client.post(LABELS, {"name": "Mañana", **data}, format="json")


def tree_subcategories(client, category_key):
    for area in client.get(TREE).json():
        for category in area["categories"]:
            if category["key"] == category_key:
                return category["subcategories"]
    raise AssertionError(category_key)


# --- Tree -----------------------------------------------------------------


def test_tree_requires_a_session(api_client):
    assert api_client.get(TREE).status_code == 401


def test_tree_lists_the_factory_rows_with_suggestions(auth_client):
    body = auth_client.get(TREE).json()
    assert len(body) == 8
    assert set(body[0]) == {
        "key",
        "name_es",
        "name_en",
        "description_es",
        "description_en",
        "categories",
    }
    subcategories = [s for area in body for c in area["categories"] for s in c["subcategories"]]
    assert len(subcategories) == Subcategory.objects.filter(user__isnull=True).count()
    first = subcategories[0]
    assert first["is_custom"] is False and first["created_locale"] is None
    assert [s["unit"] for s in first["suggestions"]] == first["allowed_units"]


def test_tree_shows_own_custom_rows_after_factory_ones_only(auth_client, user, other_user):
    user.locale = "es"
    user.save()
    create_subcategory(auth_client)
    other = Subcategory.objects.create(
        user=other_user,
        category_id=Subcategory.objects.filter(key__startswith="health.physical.")
        .first()
        .category_id,
        polarity="build",
        name_es="Yoga",
        created_locale="es",
        name_key="yoga",
        allowed_units=list(MeasureUnit.values),
        default_unit="times",
    )
    rows = tree_subcategories(auth_client, "health.physical")
    assert rows[-1]["name_es"] == "Pilates" and rows[-1]["is_custom"] is True
    assert all(row["is_custom"] is False for row in rows[:-1])
    assert other.id not in {row["id"] for row in rows}


def test_tree_serves_search_keywords_of_factory_rows_only(auth_client):
    create_subcategory(auth_client)
    rows = {row["key"]: row for row in tree_subcategories(auth_client, "health.physical")}
    hydration = rows["health.physical.hydration"]
    assert "agua" in hydration["keywords_es"] and "water" in hydration["keywords_en"]
    assert "dejar de fumar" in rows["health.physical.nicotine"]["keywords_es"]
    custom = rows[None]
    assert custom["keywords_es"] == [] and custom["keywords_en"] == []


# --- "Otro" subcategories -------------------------------------------------


def test_create_subcategory_in_the_users_language(auth_client, user):
    user.locale = "en"
    user.save()
    response = create_subcategory(auth_client, name="  Pilates ", name_alt="Pilates")
    assert response.status_code == 201
    body = response.json()
    assert body["key"] is None and body["category"] == "health.physical"
    assert body["name_en"] == "Pilates" and body["name_es"] == "Pilates"
    assert body["created_locale"] == "en" and body["is_custom"] is True
    assert body["allowed_units"][0] == body["default_unit"] == "times"
    assert sorted(body["allowed_units"]) == sorted(MeasureUnit.values)
    assert len(body["suggestions"]) == len(MeasureUnit.values)


def test_subcategory_name_is_one_word_of_letters(auth_client):
    for name in ("Pilates 2", "Yoga suave", "Pi-lates"):
        response = create_subcategory(auth_client, name=name)
        assert response.status_code == 400, name
        assert response.json()["errors"]["name"][0]["code"] == "name_invalid_characters"


def test_subcategory_needs_a_category_of_the_tree(auth_client):
    response = create_subcategory(auth_client, category="health")
    assert response.status_code == 400 and "category" in response.json()["errors"]


def test_subcategory_name_taken_by_key_and_by_factory_names(auth_client, other_user):
    assert create_subcategory(auth_client).status_code == 201
    again = create_subcategory(auth_client, name="PILATES")
    assert again.status_code == 409 and again.json()["code"] == "subcategory_name_taken"
    factory = Subcategory.objects.filter(key__startswith="health.physical.").first()
    for name in (factory.name_es, factory.name_en):
        if not name.isalpha():
            continue
        response = create_subcategory(auth_client, name=name.upper())
        assert response.status_code == 409, name
    # Another category and another user are free.
    assert create_subcategory(auth_client, category="health.mental").status_code == 201
    other = Subcategory.objects.filter(user=other_user).count()
    assert other == 0


def test_rename_subcategory_checks_the_key_again(auth_client, user):
    user.locale = "es"
    user.save()
    first = create_subcategory(auth_client).json()
    create_subcategory(auth_client, name="Yoga")
    taken = auth_client.patch(f"{SUBCATEGORIES}/{first['id']}", {"name": "yoga"}, format="json")
    assert taken.status_code == 409
    ok = auth_client.patch(
        f"{SUBCATEGORIES}/{first['id']}", {"name": "Barre", "name_alt": None}, format="json"
    )
    assert ok.status_code == 200 and ok.json()["name_es"] == "Barre"
    assert ok.json()["polarity"] == "build"


def test_factory_and_foreign_subcategories_answer_404(auth_client, other_user, api_client):
    factory = Subcategory.objects.filter(user__isnull=True).first()
    assert auth_client.patch(f"{SUBCATEGORIES}/{factory.id}", {"name": "X"}).status_code == 404
    assert auth_client.delete(f"{SUBCATEGORIES}/{factory.id}").status_code == 404
    api_client.force_login(other_user)
    theirs = create_subcategory(api_client).json()
    assert auth_client.delete(f"{SUBCATEGORIES}/{theirs['id']}").status_code == 404


def test_delete_subcategory_refused_while_an_active_habit_uses_it(auth_client, user):
    body = create_subcategory(auth_client).json()
    habit = make_habit(user, TODAY)
    Habit.objects.filter(id=habit.id).update(subcategory_id=body["id"])
    refused = auth_client.delete(f"{SUBCATEGORIES}/{body['id']}")
    assert refused.status_code == 409 and refused.json()["code"] == "subcategory_in_use"
    Habit.objects.filter(id=habit.id).update(status="archived")
    assert auth_client.delete(f"{SUBCATEGORIES}/{body['id']}").status_code == 204
    assert Subcategory.objects.get(id=body["id"]).deleted_at is not None
    assert Habit.objects.get(id=habit.id).subcategory_id is not None
    # The name is free again once deleted.
    assert create_subcategory(auth_client).status_code == 201


# --- Labels ---------------------------------------------------------------


def test_labels_require_a_session(api_client):
    assert api_client.get(LABELS).status_code == 401


def test_create_and_list_labels_with_habit_counts(auth_client, user):
    response = create_label(auth_client, name="  Fin   de semana ", name_alt="Weekend")
    assert response.status_code == 201
    body = response.json()
    assert set(body) == {
        "id",
        "name",
        "name_alt",
        "created_locale",
        "habits_count",
        "created_at",
        "updated_at",
    }
    assert body["name"] == "Fin de semana" and body["habits_count"] == 0
    habit = make_habit(user, TODAY)
    Habit.objects.filter(id=habit.id).update(label_id=body["id"])
    deleted = make_habit(user, TODAY)
    Habit.objects.filter(id=deleted.id).update(label_id=body["id"], deleted_at=timezone.now())
    listing = auth_client.get(LABELS).json()
    assert listing["count"] == 1 and listing["results"][0]["habits_count"] == 1


def test_label_name_taken_offers_the_existing_one(auth_client, other_user):
    first = create_label(auth_client).json()
    again = create_label(auth_client, name="MAÑANA")
    assert again.status_code == 409
    assert again.json()["code"] == "label_name_taken"
    assert again.json()["existing_id"] == first["id"]
    # ñ stays distinct from n (R24).
    assert create_label(auth_client, name="Manana").status_code == 201
    Label.objects.create(user=other_user, name="Noche", created_locale="es", name_key="noche")
    assert create_label(auth_client, name="Noche").status_code == 201


def test_label_name_is_letters_and_spaces(auth_client):
    for name in ("Rutina 1", "A&B", "x" * 31):
        response = create_label(auth_client, name=name)
        assert response.status_code == 400, name


def test_update_label_and_stale_update(auth_client):
    label = create_label(auth_client).json()
    ok = auth_client.patch(
        f"{LABELS}/{label['id']}",
        {"name": "Mañanas", "updated_at": label["updated_at"]},
        format="json",
    )
    assert ok.status_code == 200 and ok.json()["name"] == "Mañanas"
    stale = auth_client.patch(
        f"{LABELS}/{label['id']}",
        {"name": "Tardes", "updated_at": label["updated_at"]},
        format="json",
    )
    assert stale.status_code == 409 and stale.json()["code"] == "stale_update"


def test_rename_label_checks_the_key_again(auth_client):
    first = create_label(auth_client).json()
    create_label(auth_client, name="Noche")
    taken = auth_client.patch(f"{LABELS}/{first['id']}", {"name": "NOCHE"}, format="json")
    assert taken.status_code == 409 and taken.json()["code"] == "label_name_taken"


def test_delete_label_clears_it_from_habits_only(auth_client, user):
    label = create_label(auth_client).json()
    habit = make_habit(user, TODAY)
    Habit.objects.filter(id=habit.id).update(label_id=label["id"])
    before = Habit.objects.get(id=habit.id).change_seq
    assert auth_client.delete(f"{LABELS}/{label['id']}").status_code == 204
    habit.refresh_from_db()
    assert habit.label_id is None and habit.deleted_at is None
    assert habit.change_seq > before
    assert auth_client.get(LABELS).json()["count"] == 0
    assert create_label(auth_client).status_code == 201


def test_foreign_label_answers_404(auth_client, other_user):
    theirs = Label.objects.create(
        user=other_user, name="Noche", created_locale="es", name_key="noche"
    )
    assert auth_client.patch(f"{LABELS}/{theirs.id}", {"name": "X"}).status_code == 404
    assert auth_client.delete(f"{LABELS}/{theirs.id}").status_code == 404


def test_own_subcategories_and_labels_have_a_limit(auth_client, monkeypatch):
    """Flow 06 revision, decision 4: only live rows count."""
    monkeypatch.setattr("categories.services.custom.SUBCATEGORIES_MAX", 1)
    monkeypatch.setattr("categories.services.custom.LABELS_MAX", 1)
    first = create_subcategory(auth_client).json()
    refused = create_subcategory(auth_client, name="Yoga")
    assert refused.status_code == 422
    assert (refused.json()["code"], refused.json()["limit"]) == ("subcategory_limit_reached", 1)
    Subcategory.objects.filter(id=first["id"]).update(deleted_at=timezone.now())
    assert create_subcategory(auth_client, name="Yoga").status_code == 201

    assert create_label(auth_client).status_code == 201
    refused = create_label(auth_client, name="Noche")
    assert refused.status_code == 422
    assert refused.json()["code"] == "label_limit_reached"
