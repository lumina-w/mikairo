"""The life area tree as one user sees it (R21, R22, R25)."""

from typing import Any

from django.db.models import Count, F, Prefetch, Q, QuerySet

from categories.models import Label, LifeArea, LifeCategory, Subcategory, UnitSuggestion
from categories.units import default_suggestion


def life_area_tree(user: Any) -> list[LifeArea]:
    subcategories = (
        Subcategory.objects.visible_to(user)
        .prefetch_related("unit_suggestions")
        .order_by(F("user_id").asc(nulls_first=True), "sort_order", "name_key")
    )
    categories = LifeCategory.objects.order_by("sort_order").prefetch_related(
        Prefetch("subcategories", queryset=subcategories, to_attr="tree_subcategories")
    )
    return list(
        LifeArea.objects.order_by("sort_order").prefetch_related(
            Prefetch("categories", queryset=categories, to_attr="tree_categories")
        )
    )


def own_subcategories(user: Any) -> QuerySet[Subcategory]:
    return (
        Subcategory.objects.live()
        .filter(user=user)
        .select_related("category")
        .prefetch_related("unit_suggestions")
    )


def labels_for(user: Any) -> QuerySet[Label]:
    return (
        Label.objects.live()
        .filter(user=user)
        .annotate(habits_count=Count("habits", filter=Q(habits__deleted_at__isnull=True)))
        .order_by("name_key", "id")
    )


def suggestions_for(subcategory: Subcategory) -> list[dict[str, Any]]:
    """One suggestion per allowed unit: the override, else the unit default, else nulls."""
    overrides: dict[str, UnitSuggestion] = {
        row.unit: row for row in subcategory.unit_suggestions.all()
    }
    result = []
    for unit in subcategory.allowed_units:
        row = overrides.get(unit)
        if row is not None:
            values = {"minimum": row.minimum, "target": row.target, "serving": row.serving}
        else:
            default = default_suggestion(unit, subcategory.polarity)
            values = (
                default._asdict() if default else {"minimum": None, "target": None, "serving": None}
            )
        result.append({"unit": unit, **values})
    return result
