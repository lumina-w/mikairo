from typing import Any

from django.conf import settings
from django.contrib.postgres.fields import ArrayField
from django.db import models
from django.db.models.functions import Lower

from accounts.models import Locale
from core.enums import CategoryColor, MeasureUnit, Polarity
from core.models import BaseModel, ChangeSeqModel


class CategoryQuerySet(models.QuerySet["Category"]):
    def live(self) -> "CategoryQuerySet":
        return self.filter(deleted_at__isnull=True)


class Category(BaseModel, ChangeSeqModel):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="categories"
    )
    name = models.CharField(max_length=40)
    color = models.CharField(max_length=10, choices=CategoryColor.choices)
    sort_order = models.IntegerField(default=0)
    deleted_at = models.DateTimeField(null=True, blank=True)

    objects = CategoryQuerySet.as_manager()

    class Meta:
        ordering = ["sort_order", "name"]
        constraints = [
            models.UniqueConstraint(
                "user",
                Lower("name"),
                condition=models.Q(deleted_at__isnull=True),
                name="uniq_live_category_name_per_user",
            ),
        ]

    def __str__(self) -> str:
        return self.name


class LifeArea(BaseModel):
    """Factory node, the same for every user (ADR 0020, life-area-tree.md)."""

    key = models.CharField(max_length=40, unique=True)
    name_es = models.CharField(max_length=40)
    name_en = models.CharField(max_length=40)
    description_es = models.CharField(max_length=200)
    description_en = models.CharField(max_length=200)
    sort_order = models.IntegerField(default=0)

    class Meta:
        ordering = ["sort_order"]

    def __str__(self) -> str:
        return self.key


class LifeCategory(BaseModel):
    area = models.ForeignKey(LifeArea, on_delete=models.PROTECT, related_name="categories")
    key = models.CharField(max_length=60, unique=True)
    name_es = models.CharField(max_length=40)
    name_en = models.CharField(max_length=40)
    sort_order = models.IntegerField(default=0)

    class Meta:
        ordering = ["area__sort_order", "sort_order"]

    def __str__(self) -> str:
        return self.key


class SubcategoryQuerySet(models.QuerySet["Subcategory"]):
    def live(self) -> "SubcategoryQuerySet":
        return self.filter(deleted_at__isnull=True)

    def visible_to(self, user: Any) -> "SubcategoryQuerySet":
        """Factory rows plus the user's own live "Otro" rows."""
        return self.live().filter(models.Q(user__isnull=True) | models.Q(user=user))


class Subcategory(BaseModel, ChangeSeqModel):
    """Factory rows (key set, no user) and a user's "Otro" rows (R22) in one table."""

    category = models.ForeignKey(
        LifeCategory, on_delete=models.PROTECT, related_name="subcategories"
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="subcategories",
    )
    key = models.CharField(max_length=80, unique=True, null=True, blank=True)
    polarity = models.CharField(max_length=8, choices=Polarity.choices)
    name_es = models.CharField(max_length=40, null=True, blank=True)
    name_en = models.CharField(max_length=40, null=True, blank=True)
    created_locale = models.CharField(max_length=2, choices=Locale.choices, null=True, blank=True)
    name_key = models.CharField(max_length=40)
    allowed_units = ArrayField(models.CharField(max_length=16, choices=MeasureUnit.choices))
    default_unit = models.CharField(max_length=16, choices=MeasureUnit.choices)
    sort_order = models.IntegerField(default=0)
    deleted_at = models.DateTimeField(null=True, blank=True)

    objects = SubcategoryQuerySet.as_manager()

    class Meta:
        ordering = ["sort_order", "name_key"]
        constraints = [
            models.CheckConstraint(
                condition=(
                    models.Q(user__isnull=True, key__isnull=False, deleted_at__isnull=True)
                    | models.Q(user__isnull=False, key__isnull=True, created_locale__isnull=False)
                ),
                name="subcategory_factory_or_custom",
            ),
            models.UniqueConstraint(
                "user",
                "category",
                "name_key",
                condition=models.Q(user__isnull=False, deleted_at__isnull=True),
                name="uniq_live_custom_subcategory_name",
            ),
        ]

    def __str__(self) -> str:
        return self.key or self.name_key

    @property
    def is_factory(self) -> bool:
        return self.user_id is None


class UnitSuggestion(BaseModel):
    """A subcategory's prefilled minimum and target for one unit (R25)."""

    subcategory = models.ForeignKey(
        Subcategory, on_delete=models.CASCADE, related_name="unit_suggestions"
    )
    unit = models.CharField(max_length=16, choices=MeasureUnit.choices)
    minimum = models.BigIntegerField()
    target = models.BigIntegerField()
    serving = models.BigIntegerField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint("subcategory", "unit", name="uniq_unit_suggestion"),
        ]

    def __str__(self) -> str:
        return f"{self.subcategory_id}:{self.unit}"


class LabelQuerySet(models.QuerySet["Label"]):
    def live(self) -> "LabelQuerySet":
        return self.filter(deleted_at__isnull=True)


class Label(BaseModel, ChangeSeqModel):
    """The optional fourth level of a habit (R23)."""

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="labels"
    )
    name = models.CharField(max_length=30)
    name_alt = models.CharField(max_length=30, null=True, blank=True)
    created_locale = models.CharField(max_length=2, choices=Locale.choices)
    name_key = models.CharField(max_length=30)
    deleted_at = models.DateTimeField(null=True, blank=True)

    objects = LabelQuerySet.as_manager()

    class Meta:
        ordering = ["name_key"]
        constraints = [
            models.UniqueConstraint(
                "user",
                "name_key",
                condition=models.Q(deleted_at__isnull=True),
                name="uniq_live_label_name",
            ),
        ]

    def __str__(self) -> str:
        return self.name
