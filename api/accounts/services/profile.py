"""Profile and preference changes (R1, R12)."""

import contextlib
from datetime import timedelta
from typing import Any

from django.conf import settings
from django.db import transaction
from django.http import HttpRequest
from django.utils import timezone

from accounts.models import ConsentKind, Locale, WeekStartChange
from accounts.services.consent import record_consent, set_sensitive_consent
from accounts.services.onboarding import ensure_can_complete, validate_birth_date
from core.time import local_date_of, local_today


def _language_of(request: HttpRequest | None) -> str:
    code = (getattr(request, "LANGUAGE_CODE", "") or "")[:2]
    return code if code in Locale.values else settings.LANGUAGE_CODE


def apply_signup_profile(
    user: Any, data: dict[str, Any], *, request: HttpRequest | None = None
) -> None:
    """Store the signup fields and the privacy consent (Law 1581)."""
    now = timezone.now()
    user.display_name = data.get("display_name") or ""
    user.locale = data.get("locale") or _language_of(request)
    user.timezone = data.get("timezone") or "UTC"
    # Only the Google sign up brings these two (`accounts.headless`), already checked (R31).
    user.birth_date = data.get("birth_date")
    user.google_profile_fields = data.get("google_profile_fields") or []
    user.privacy_policy_version = data["privacy_policy_version"]
    user.privacy_accepted_at = now
    user.sensitive_data_consent_at = now if data.get("sensitive_data_consent") else None
    user.save()
    record_consent(
        user, ConsentKind.PRIVACY_POLICY, True, at=now, policy_version=user.privacy_policy_version
    )
    if user.sensitive_data_consent_at is not None:
        record_consent(user, ConsentKind.SENSITIVE_DATA, True, at=now)


@transaction.atomic
def update_profile(user: Any, data: dict[str, Any]) -> Any:
    """Apply a validated PATCH /me payload.

    Changing `timezone` takes effect from the current day (R1); a new
    `week_start_day` from the first new start day on, with a transition week
    before it (R12, flow 04: `change_week_start`). `onboarding_completed`
    sets or clears `onboarding_completed_at`, and the first completion needs
    every onboarding step (flow 03); `birth_date` follows R31 in the
    timezone of this same payload. The two `notify_*` flags are preferences
    of the alerts the PWA fires on the device. `default_focus_preset` is the
    preset every session starts with (flow 16).
    """
    fields = [
        "display_name",
        "locale",
        "timezone",
        "theme",
        "notify_focus_phase_end",
        "notify_reports",
    ]
    changed = []
    for name in fields:
        if name in data and getattr(user, name) != data[name]:
            setattr(user, name, data[name])
            changed.append(name)
    if "week_start_day" in data and change_week_start(user, data["week_start_day"]):
        changed.append("week_start_day")
    if "birth_date" in data:
        validate_birth_date(user, data["birth_date"])
        if user.birth_date != data["birth_date"]:
            user.birth_date = data["birth_date"]
            changed.append("birth_date")
    if "default_focus_preset" in data and set_default_focus_preset(
        user, data["default_focus_preset"]
    ):
        changed.append("default_focus_preset")
    if "sensitive_data_consent" in data and set_sensitive_consent(
        user, bool(data["sensitive_data_consent"])
    ):
        changed.append("sensitive_data_consent_at")
    if "onboarding_completed" in data:
        # True keeps the first completion time (idempotent); false clears it.
        if data["onboarding_completed"] and user.onboarding_completed_at is None:
            ensure_can_complete(user)
            user.onboarding_completed_at = timezone.now()
            changed.append("onboarding_completed_at")
        elif not data["onboarding_completed"] and user.onboarding_completed_at is not None:
            user.onboarding_completed_at = None
            changed.append("onboarding_completed_at")
    # A value the person changed is no longer the one Google sent.
    from_google = [name for name in user.google_profile_fields if name not in changed]
    if from_google != user.google_profile_fields:
        user.google_profile_fields = from_google
        changed.append("google_profile_fields")
    if changed:
        user.save(update_fields=[*changed, "updated_at"])
    return user


def set_default_focus_preset(user: Any, preset_id: Any) -> bool:
    """A built-in preset or one of the user's own; None goes back to the
    built-in 50/10. Returns whether it changed."""
    from focus.services.presets import find_preset

    if preset_id == user.default_focus_preset_id:
        return False
    user.default_focus_preset = (
        None if preset_id is None else find_preset(user, preset_id, field="default_focus_preset")
    )
    return True


def change_week_start(user: Any, day: int) -> bool:
    """Flow 04, decision 3: the new weeks start on the first `day` on or after
    today; the week in progress ends the day before (a transition week). Earlier
    weeks keep their boundaries, and a change still pending is replaced.
    Returns whether `User.week_start_day` changed."""
    today = local_today(user)
    rows = list(WeekStartChange.objects.select_for_update().filter(user=user))
    if not rows:
        if day == user.week_start_day:
            return False
        rows = [
            WeekStartChange.objects.create(
                user=user,
                day=user.week_start_day,
                effective_on=min(local_date_of(user, user.created_at), today),
            )
        ]
    for row in rows:
        if row.effective_on > today:
            row.delete()
    in_force = [row for row in rows if row.effective_on <= today]
    if day != in_force[-1].day:
        effective_on = today + timedelta(days=(day - today.weekday()) % 7)
        WeekStartChange.objects.update_or_create(
            user=user, effective_on=effective_on, defaults={"day": day}
        )
    with contextlib.suppress(AttributeError):  # not cached yet
        del user.weeks  # through `del`, which a lazy request user forwards
    if user.week_start_day == day:
        return False
    user.week_start_day = day
    return True
