"""Consents and their history (flow 05, decisions 4, 5 and 7)."""

from datetime import datetime
from typing import Any

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from accounts.models import ConsentEvent, ConsentKind
from core.errors import field_error


def record_consent(
    user: Any, kind: str, given: bool, *, at: datetime, policy_version: str = ""
) -> ConsentEvent:
    return ConsentEvent.objects.create(
        user=user, kind=kind, given=given, policy_version=policy_version, created_at=at
    )


def policy_is_current(user: Any) -> bool:
    return bool(user.privacy_policy_version) and (
        user.privacy_policy_version == str(settings.PRIVACY_POLICY_VERSION)
    )


@transaction.atomic
def accept_privacy_policy(user: Any, version: str) -> Any:
    """`POST /me/privacy-acceptance`: only the version in force is accepted.
    Accepting it again keeps the first acceptance and writes nothing."""
    current = str(settings.PRIVACY_POLICY_VERSION)
    if version != current:
        raise field_error("version", "not_current", _("Accept the privacy policy in force."))
    if user.privacy_policy_version == current:
        return user
    now = timezone.now()
    user.privacy_policy_version = current
    user.privacy_accepted_at = now
    user.save(update_fields=["privacy_policy_version", "privacy_accepted_at", "updated_at"])
    record_consent(user, ConsentKind.PRIVACY_POLICY, True, at=now, policy_version=current)
    return user


def set_sensitive_consent(user: Any, wanted: bool) -> bool:
    """Give or withdraw the sensitive data consent; returns whether it changed.
    Withdrawing deletes nothing (privacy requirements, item 5)."""
    if wanted == (user.sensitive_data_consent_at is not None):
        return False
    now = timezone.now()
    user.sensitive_data_consent_at = now if wanted else None
    record_consent(user, ConsentKind.SENSITIVE_DATA, wanted, at=now)
    return True


def export_consent_events(user: Any) -> list[dict[str, Any]]:
    return [
        {
            "kind": event.kind,
            "given": event.given,
            "policy_version": event.policy_version,
            "created_at": event.created_at,
        }
        for event in ConsentEvent.objects.filter(user=user)
    ]


def export_week_starts(user: Any) -> list[dict[str, Any]]:
    return [
        {"effective_on": row.effective_on, "day": row.day, "created_at": row.created_at}
        for row in user.week_start_changes.all()
    ]
