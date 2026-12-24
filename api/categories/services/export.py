from typing import Any

from categories.models import Label, Subcategory


def export_subcategories(user: Any) -> list[dict[str, Any]]:
    """The user's own "Otro" subcategories (R22)."""
    return [
        {
            "id": str(s.id),
            "category": s.category.key,
            "polarity": s.polarity,
            "name_es": s.name_es,
            "name_en": s.name_en,
            "created_locale": s.created_locale,
            "created_at": s.created_at,
        }
        for s in Subcategory.objects.live().filter(user=user).select_related("category")
    ]


def export_labels(user: Any) -> list[dict[str, Any]]:
    """The user's labels (R23)."""
    return [
        {
            "id": str(label.id),
            "name": label.name,
            "name_alt": label.name_alt,
            "created_locale": label.created_locale,
            "created_at": label.created_at,
        }
        for label in Label.objects.live().filter(user=user)
    ]
