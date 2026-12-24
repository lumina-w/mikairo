"""The user's own nodes of the tree: "Otro" subcategories (R22) and labels (R23)."""

from typing import Any

from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from accounts.models import Locale
from categories.models import Label, LifeCategory, Subcategory
from core.enums import LABELS_MAX, SUBCATEGORIES_MAX, MeasureUnit
from core.errors import ApiError, ErrorCode, field_error
from core.models import update_with_change_seq
from core.names import InvalidNameError, clean_display_name, name_key

SUBCATEGORY_DEFAULT_UNIT = MeasureUnit.TIMES


def _custom_units() -> list[str]:
    """Every unit (R22), the default first like the factory rows."""
    others = [unit for unit in MeasureUnit.values if unit != SUBCATEGORY_DEFAULT_UNIT]
    return [SUBCATEGORY_DEFAULT_UNIT, *others]


def _key_of(field: str, text: str) -> str:
    try:
        return name_key(text)
    except InvalidNameError as exc:
        raise field_error(
            field, "name_invalid_characters", _("Use letters and spaces only.")
        ) from exc


def _names(user: Any, data: dict[str, Any]) -> dict[str, str | None]:
    """Map `name` and `name_alt` onto the `es` and `en` columns by the user's language."""
    own = user.locale if user.locale in Locale.values else Locale.ES
    other = Locale.EN if own == Locale.ES else Locale.ES
    out: dict[str, str | None] = {}
    if "name" in data:
        out[f"name_{own}"] = clean_display_name(data["name"])
    if "name_alt" in data:
        alt = data["name_alt"]
        out[f"name_{other}"] = clean_display_name(alt) if alt else None
    return out


# --- "Otro" subcategories -------------------------------------------------


def _subcategory_taken() -> ApiError:
    return ApiError(
        409,
        ErrorCode.SUBCATEGORY_NAME_TAKEN,
        _("That category already has a subcategory with that name."),
        errors={"name": [{"code": "subcategory_name_taken", "message": str(_("Already in use."))}]},
    )


def _subcategory_key(name: str) -> str:
    key = _key_of("name", name)
    if " " in key:
        raise field_error("name", "name_invalid_characters", _("Use a single word."))
    return key


def _factory_keys(category: LifeCategory) -> set[str]:
    """Keys of the factory names of a category; names with other characters cannot clash."""
    keys = set()
    for factory in Subcategory.objects.filter(category=category, user__isnull=True):
        for text in (factory.name_es, factory.name_en):
            try:
                keys.add(name_key(text or ""))
            except InvalidNameError:
                continue
    return keys


def _subcategory_key_taken(
    user: Any, category: LifeCategory, key: str, exclude: Any = None
) -> bool:
    if key in _factory_keys(category):
        return True
    custom = Subcategory.objects.live().filter(user=user, category=category, name_key=key)
    if exclude is not None:
        custom = custom.exclude(id=exclude)
    return custom.exists()


def create_subcategory(user: Any, data: dict[str, Any]) -> Subcategory:
    category = LifeCategory.objects.filter(key=data["category"]).first()
    if category is None:
        raise field_error("category", "invalid", _("Choose a category of the tree."))
    key = _subcategory_key(data["name"])
    if data.get("name_alt"):
        _key_of("name_alt", data["name_alt"])
    if _subcategory_key_taken(user, category, key):
        raise _subcategory_taken()
    if Subcategory.objects.live().filter(user=user).count() >= SUBCATEGORIES_MAX:
        raise ApiError(
            422,
            ErrorCode.SUBCATEGORY_LIMIT_REACHED,
            _("You have reached the most subcategories of your own. Delete one to add another."),
            extra={"limit": SUBCATEGORIES_MAX},
        )
    try:
        with transaction.atomic():
            return Subcategory.objects.create(
                user=user,
                category=category,
                polarity=data["polarity"],
                created_locale=user.locale if user.locale in Locale.values else Locale.ES,
                name_key=key,
                allowed_units=_custom_units(),
                default_unit=SUBCATEGORY_DEFAULT_UNIT,
                **_names(user, data),
            )
    except IntegrityError as exc:  # concurrent create with the same key
        raise _subcategory_taken() from exc


def update_subcategory(subcategory: Subcategory, data: dict[str, Any]) -> Subcategory:
    user = subcategory.user
    if "name" in data:
        key = _subcategory_key(data["name"])
        if _subcategory_key_taken(user, subcategory.category, key, exclude=subcategory.id):
            raise _subcategory_taken()
        subcategory.name_key = key
    if data.get("name_alt"):
        _key_of("name_alt", data["name_alt"])
    for field, value in _names(user, data).items():
        setattr(subcategory, field, value)
    try:
        with transaction.atomic():
            subcategory.save()
    except IntegrityError as exc:
        raise _subcategory_taken() from exc
    return subcategory


@transaction.atomic
def delete_subcategory(subcategory: Subcategory) -> None:
    """Soft delete, refused while an active habit uses it (R22)."""
    from habits.models import HabitStatus

    if subcategory.habits.live().filter(status=HabitStatus.ACTIVE).exists():
        raise ApiError(
            409,
            ErrorCode.SUBCATEGORY_IN_USE,
            _("Archive or move its active habits first."),
        )
    subcategory.deleted_at = timezone.now()
    subcategory.save()


# --- Labels ---------------------------------------------------------------


def _label_taken(existing: Label) -> ApiError:
    return ApiError(
        409,
        ErrorCode.LABEL_NAME_TAKEN,
        _("You already have a label with that name."),
        errors={"name": [{"code": "label_name_taken", "message": str(_("Already in use."))}]},
        extra={"existing_id": str(existing.id)},
    )


def _existing_label(user: Any, key: str, exclude: Any = None) -> Label | None:
    labels = Label.objects.live().filter(user=user, name_key=key)
    if exclude is not None:
        labels = labels.exclude(id=exclude)
    return labels.first()


def create_label(user: Any, data: dict[str, Any]) -> Label:
    name = clean_display_name(data["name"])
    key = _key_of("name", name)
    if data.get("name_alt"):
        _key_of("name_alt", data["name_alt"])
    existing = _existing_label(user, key)
    if existing is not None:
        raise _label_taken(existing)
    if Label.objects.live().filter(user=user).count() >= LABELS_MAX:
        raise ApiError(
            422,
            ErrorCode.LABEL_LIMIT_REACHED,
            _("You have reached the most labels. Delete one to add another."),
            extra={"limit": LABELS_MAX},
        )
    alt = data.get("name_alt")
    try:
        with transaction.atomic():
            return Label.objects.create(
                user=user,
                name=name,
                name_alt=clean_display_name(alt) if alt else None,
                created_locale=user.locale if user.locale in Locale.values else Locale.ES,
                name_key=key,
            )
    except IntegrityError as exc:
        existing = _existing_label(user, key)
        if existing is None:
            raise
        raise _label_taken(existing) from exc


def update_label(label: Label, data: dict[str, Any]) -> Label:
    if "name" in data:
        name = clean_display_name(data["name"])
        key = _key_of("name", name)
        existing = _existing_label(label.user, key, exclude=label.id)
        if existing is not None:
            raise _label_taken(existing)
        label.name, label.name_key = name, key
    if "name_alt" in data:
        alt = data["name_alt"]
        if alt:
            _key_of("name_alt", alt)
        label.name_alt = clean_display_name(alt) if alt else None
    label.save()
    return label


@transaction.atomic
def delete_label(label: Label) -> None:
    """Soft delete; its habits lose the label and nothing else changes (R23)."""
    now = timezone.now()
    update_with_change_seq(label.habits.all(), label=None, updated_at=now)
    label.deleted_at = now
    label.save()
