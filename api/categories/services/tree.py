"""Loads the factory life area tree (ADR 0020) from categories/data/life_area_tree.json."""

import json
from pathlib import Path
from typing import Any

from core.names import name_key

TREE_FILE = Path(__file__).resolve().parent.parent / "data" / "life_area_tree.json"


def load_tree_data(path: Path = TREE_FILE) -> dict[str, Any]:
    with path.open(encoding="utf-8") as handle:
        data: dict[str, Any] = json.load(handle)
    return data


def _keywords(subcategory_model: Any, sub: dict[str, Any]) -> dict[str, list[str]]:
    """The search words, skipped for historical models older than migration 0007."""
    names = {field.name for field in subcategory_model._meta.get_fields()}
    if "keywords_es" not in names:
        return {}
    return {"keywords_es": sub.get("keywords_es", []), "keywords_en": sub.get("keywords_en", [])}


def seed_tree(
    area_model: Any,
    category_model: Any,
    subcategory_model: Any,
    suggestion_model: Any,
    data: dict[str, Any] | None = None,
) -> None:
    """Create or update every factory node by key, so it runs again safely.

    Takes the model classes so a data migration can pass its historical models.
    Factory rows keep change_seq 0: they are not part of the device sync.
    """
    data = data if data is not None else load_tree_data()
    subcategories: dict[str, Any] = {}
    for area_order, area in enumerate(data["areas"]):
        area_row, _ = area_model.objects.update_or_create(
            key=area["key"],
            defaults={
                "name_es": area["name_es"],
                "name_en": area["name_en"],
                "description_es": area["description_es"],
                "description_en": area["description_en"],
                "sort_order": area_order,
            },
        )
        for category_order, category in enumerate(area["categories"]):
            category_row, _ = category_model.objects.update_or_create(
                key=category["key"],
                defaults={
                    "area": area_row,
                    "name_es": category["name_es"],
                    "name_en": category["name_en"],
                    "sort_order": category_order,
                },
            )
            for order, sub in enumerate(category["subcategories"]):
                subcategories[sub["key"]], _ = subcategory_model.objects.update_or_create(
                    key=sub["key"],
                    defaults={
                        "category": category_row,
                        "user": None,
                        "polarity": sub["polarity"],
                        "name_es": sub["name_es"],
                        "name_en": sub["name_en"],
                        "name_key": name_key(sub["name_es"]),
                        "allowed_units": sub["units"],
                        "default_unit": sub["units"][0],
                        "sort_order": order,
                        **_keywords(subcategory_model, sub),
                    },
                )
    for suggestion in data["suggestions"]:
        suggestion_model.objects.update_or_create(
            subcategory=subcategories[suggestion["subcategory"]],
            unit=suggestion["unit"],
            defaults={
                "minimum": suggestion["minimum"],
                "target": suggestion["target"],
                "serving": suggestion["serving"],
            },
        )
