import re
from pathlib import Path

import pytest
from django.db import IntegrityError

from categories.models import Label, LifeArea, LifeCategory, Subcategory, UnitSuggestion
from categories.services.tree import load_tree_data, seed_tree
from categories.units import default_suggestion
from core.enums import MeasureUnit, Polarity

TREE_DOC = Path(__file__).resolve().parents[2] / "docs" / "product" / "life-area-tree.md"
UNIT_NAMES = {
    "Yes/No": "yes_no",
    "Times": "times",
    "Time": "minutes",
    "Volume": "milliliters",
    "Weight": "grams",
    "Steps": "steps",
    "Distance": "meters",
    "Pages": "pages",
    "Words": "words",
    "Energy": "kilocalories",
    "Money": "money",
}


def _doc_rows():
    """Every factory subcategory row of the areas tables: key, polarity, units."""
    rows = {}
    for line in TREE_DOC.read_text(encoding="utf-8").splitlines():
        match = re.match(r"^\|.*\| `([a-z_]+\.[a-z_]+\.[a-z_]+)` \| (\w+) \| ([^|]+) \|", line)
        if match:
            key, polarity, units = match.groups()
            rows[key] = (polarity.lower(), [UNIT_NAMES[u.strip()] for u in units.split(",")])
    return rows


@pytest.mark.django_db
def test_migration_seeds_the_whole_tree():
    assert LifeArea.objects.count() == 8
    assert LifeCategory.objects.count() == 27
    assert Subcategory.objects.filter(user__isnull=True).count() == 138
    assert UnitSuggestion.objects.count() == 13
    hydration = Subcategory.objects.get(key="health.physical.hydration")
    assert hydration.category.area.key == "health"
    assert hydration.default_unit == MeasureUnit.MILLILITERS
    assert hydration.unit_suggestions.get().serving == 250
    assert "agua" in hydration.keywords_es and "water" in hydration.keywords_en


@pytest.mark.django_db
def test_seed_runs_again_without_duplicates():
    seed_tree(LifeArea, LifeCategory, Subcategory, UnitSuggestion)
    assert Subcategory.objects.count() == 138
    assert UnitSuggestion.objects.count() == 13


def test_seed_file_matches_the_tree_doc():
    doc = _doc_rows()
    data = load_tree_data()
    seeded = {
        sub["key"]: (sub["polarity"], sub["units"])
        for area in data["areas"]
        for category in area["categories"]
        for sub in category["subcategories"]
    }
    assert len(doc) == 138
    assert seeded == doc


def test_suggestions_use_an_allowed_unit():
    data = load_tree_data()
    units = {
        sub["key"]: sub["units"]
        for area in data["areas"]
        for category in area["categories"]
        for sub in category["subcategories"]
    }
    for suggestion in data["suggestions"]:
        assert suggestion["unit"] in units[suggestion["subcategory"]]


def test_default_suggestions():
    assert default_suggestion(MeasureUnit.MINUTES, Polarity.QUIT) == (120, 60, None)
    assert default_suggestion(MeasureUnit.MONEY, Polarity.BUILD) is None
    assert default_suggestion(MeasureUnit.STEPS, Polarity.QUIT) is None


@pytest.mark.django_db
def test_custom_subcategory_name_is_unique_per_user_and_category(user, other_user):
    category = LifeCategory.objects.get(key="health.physical")

    def create(owner, **extra):
        return Subcategory.objects.create(
            category=category,
            user=owner,
            polarity=Polarity.BUILD,
            name_es="Yoga",
            created_locale="es",
            name_key="yoga",
            allowed_units=list(MeasureUnit.values),
            default_unit=MeasureUnit.MINUTES,
            **extra,
        )

    first = create(user)
    assert first.change_seq > 0
    assert not first.is_factory
    create(other_user)
    with pytest.raises(IntegrityError):
        create(user)


@pytest.mark.django_db
def test_custom_subcategory_cannot_carry_a_factory_key(user):
    with pytest.raises(IntegrityError):
        Subcategory.objects.create(
            category=LifeCategory.objects.get(key="health.physical"),
            user=user,
            key="health.physical.yoga",
            polarity=Polarity.BUILD,
            name_es="Yoga",
            created_locale="es",
            name_key="yoga",
            allowed_units=["minutes"],
            default_unit="minutes",
        )


@pytest.mark.django_db
def test_visible_to_returns_factory_and_own_rows(user, other_user):
    category = LifeCategory.objects.get(key="money.saving")
    for owner in (user, other_user):
        Subcategory.objects.create(
            category=category,
            user=owner,
            polarity=Polarity.BUILD,
            name_es="Alcancía",
            created_locale="es",
            name_key="alcancia",
            allowed_units=["money"],
            default_unit="money",
        )
    visible = Subcategory.objects.visible_to(user)
    assert visible.filter(user__isnull=False).get().user == user
    assert visible.filter(user__isnull=True).count() == 138


@pytest.mark.django_db
def test_label_name_is_unique_per_user(user):
    Label.objects.create(user=user, name="Mañana", created_locale="es", name_key="mañana")
    with pytest.raises(IntegrityError):
        Label.objects.create(user=user, name="MAÑANA", created_locale="es", name_key="mañana")
