from typing import Any

from django.db.models import Q
from django.utils.translation import gettext_lazy as _

from core.errors import ApiError, field_error
from focus.models import FocusPreset


def find_preset(user: Any, preset_id: Any, *, field: str) -> FocusPreset:
    """A built-in preset or one of the user's own; `field` carries the error."""
    preset = (
        FocusPreset.objects.filter(id=preset_id).filter(Q(user=user) | Q(user__isnull=True)).first()
    )
    if preset is None:
        raise field_error(field, "does_not_exist", _("Unknown preset."))
    return preset


def editable(preset: FocusPreset) -> FocusPreset:
    if preset.is_default:
        raise ApiError(403, "preset_not_editable", _("Default presets cannot be changed."))
    return preset


def create_preset(user: Any, data: dict[str, Any]) -> FocusPreset:
    return FocusPreset.objects.create(user=user, **data)


def update_preset(preset: FocusPreset, data: dict[str, Any]) -> FocusPreset:
    editable(preset)
    for key, value in data.items():
        setattr(preset, key, value)
    preset.save()
    return preset


def delete_preset(preset: FocusPreset) -> None:
    editable(preset).delete()


def export_presets(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "id": str(p.id),
            "name": p.name,
            "work_minutes": p.work_minutes,
            "break_minutes": p.break_minutes,
            "long_break_minutes": p.long_break_minutes,
            "cycles": p.cycles,
        }
        for p in FocusPreset.objects.filter(user=user).order_by("created_at")
    ]
