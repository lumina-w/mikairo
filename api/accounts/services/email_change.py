"""Changing the account email (flow 04): the new address takes effect once confirmed."""

import hashlib
import logging
import secrets
from datetime import timedelta
from typing import Any

from allauth.account.models import EmailAddress
from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.http import HttpRequest
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from accounts.models import EmailChange
from accounts.services.deletion import recently_reauthenticated
from accounts.services.mail import send_user_email
from core.audit import record
from core.errors import ApiError, ErrorCode, field_error
from core.models import AuditAction

logger = logging.getLogger(__name__)

LINK_LIFETIME = timedelta(hours=24)


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _is_taken(email: str, user: Any) -> bool:
    return (
        get_user_model().objects.filter(email__iexact=email).exclude(pk=user.pk).exists()
        or EmailAddress.objects.filter(email__iexact=email).exclude(user_id=user.pk).exists()
    )


def pending_email(user: Any) -> str | None:
    return (
        EmailChange.objects.filter(user_id=user.pk, expires_at__gt=timezone.now())
        .values_list("email", flat=True)
        .first()
    )


def request_email_change(request: HttpRequest, user: Any, email: str) -> None:
    """Send the confirmation link to the new address; a previous link stops working.

    An address with an account gets a notice instead of the link and the answer is
    the same, so nobody learns which addresses are registered.
    """
    if not recently_reauthenticated(request):
        raise ApiError(
            401, ErrorCode.REAUTHENTICATION_REQUIRED, _("Confirm your password and try again.")
        )
    email = email.strip().lower()
    if email == user.email:
        raise field_error("email", "unchanged", _("This is already your email."))
    token = secrets.token_urlsafe(32)
    EmailChange.objects.update_or_create(
        user=user,
        defaults={
            "email": email,
            "token_hash": _hash(token),
            "expires_at": timezone.now() + LINK_LIFETIME,
        },
    )
    if _is_taken(email, user):
        send_user_email(user, "email_change_taken", to=email)
    else:
        send_user_email(user, "email_change_confirm", {"key": token}, to=email)


def cancel_email_change(user: Any) -> None:
    EmailChange.objects.filter(user=user).delete()


def confirm_email_change(request: HttpRequest, user: Any, key: str) -> Any:
    """Move the account to the new address and tell the previous one.

    Only the signed-in owner can confirm: whoever reads a mailbox typed by
    mistake must not be able to take the account.
    """
    unavailable = ApiError(
        410,
        ErrorCode.EMAIL_CHANGE_UNAVAILABLE,
        _("Ask for the email change again to get a new link."),
    )
    previous = user.email
    try:
        with transaction.atomic():
            change = (
                EmailChange.objects.select_for_update()
                .filter(user=user, token_hash=_hash(key), expires_at__gt=timezone.now())
                .first()
            )
            if change is None or _is_taken(change.email, user):
                raise unavailable
            user.email = change.email
            user.email_verified = True
            user.save(update_fields=["email", "email_verified", "updated_at"])
            EmailAddress.objects.filter(user=user).delete()
            EmailAddress.objects.create(user=user, email=user.email, primary=True, verified=True)
            change.delete()
            record(AuditAction.EMAIL_CHANGE, user=user, request=request)
    except IntegrityError as error:
        # Someone registered the address between the check and the write.
        user.email = previous
        raise unavailable from error
    try:
        send_user_email(user, "email_changed", to=previous)
    except Exception:
        logger.exception("email_changed_notice_failed")
    return user


def purge_expired_email_changes() -> int:
    return EmailChange.objects.filter(expires_at__lte=timezone.now()).delete()[0]
