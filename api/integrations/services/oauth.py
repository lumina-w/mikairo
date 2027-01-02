"""Google Calendar connection: OAuth with state and PKCE, token storage, revoke."""

import base64
import hashlib
import logging
import secrets
import time
from datetime import timedelta
from typing import Any

from allauth.socialaccount.models import SocialAccount
from django.db import transaction
from django.http import HttpRequest
from django.utils import timezone
from django.utils.translation import gettext_lazy as _

from core import crypto
from core.audit import record
from core.errors import ApiError, ErrorCode
from core.models import AuditAction
from integrations.models import CalendarConnection, CalendarSource, CalendarStatus
from integrations.providers import get_provider
from integrations.providers.google import SCOPES, ProviderError
from integrations.services.links import break_links, changing_events

logger = logging.getLogger(__name__)
STATE_KEY = "calendar_oauth"
STATE_TTL = 600
# Where the callback sends the user back (flow 12, decision 4); never read from the callback.
RETURN_PATHS = {"settings": "/settings/calendar", "today": "/today", "habit_form": "/habits/new"}


def start_connect(request: HttpRequest, return_to: str = "settings") -> str:
    user: Any = request.user
    if CalendarConnection.objects.filter(user=user, status=CalendarStatus.ACTIVE).exists():
        raise ApiError(
            409, ErrorCode.CALENDAR_ALREADY_CONNECTED, _("A calendar is already connected.")
        )
    state = secrets.token_urlsafe(32)
    verifier = secrets.token_urlsafe(64)
    challenge = (
        base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    )
    request.session[STATE_KEY] = {
        "state": state,
        "verifier": verifier,
        "at": int(time.time()),
        "return_to": return_to if return_to in RETURN_PATHS else "settings",
    }
    return get_provider().authorization_url(state, challenge, _google_sign_in_email(user))


def _google_sign_in_email(user: Any) -> str:
    """The Google account the user signs in with, so Google preselects it and only asks for the
    calendar scope; empty for an email-only account, which picks its Google account itself."""
    account = SocialAccount.objects.filter(user=user, provider="google").first()
    if account is None:
        return ""
    return str(account.extra_data.get("email") or user.email)


def _pop_state(request: HttpRequest, state: str) -> tuple[str | None, str]:
    """The PKCE verifier (None when the state is bad or old) and the return screen."""
    stored = request.session.pop(STATE_KEY, None) or {}
    return_to = RETURN_PATHS.get(str(stored.get("return_to")), RETURN_PATHS["settings"])
    if not stored or not secrets.compare_digest(str(stored.get("state", "")), state or ""):
        return None, return_to
    if int(time.time()) - int(stored.get("at", 0)) > STATE_TTL:
        return None, return_to
    return str(stored["verifier"]), return_to


def complete_callback(
    request: HttpRequest, code: str | None, state: str | None, error: str | None
) -> tuple[str, str]:
    """The result code for the redirect (connected or an error code) and the path to go back to."""
    user: Any = request.user
    verifier, return_to = _pop_state(request, state or "")
    if verifier is None:
        return "invalid_state", return_to
    if error or not code:
        return "access_denied", return_to
    provider = get_provider()
    try:
        tokens = provider.exchange_code(code, verifier)
        # The person can leave one unchecked; a wider calendar scope is refused too.
        if {s for s in tokens.scopes if "/auth/calendar" in s} != set(SCOPES):
            provider.revoke(tokens.access_token)
            return "invalid_scope", return_to
        calendars = provider.list_calendars(tokens.access_token)
    except ProviderError as exc:
        logger.warning("calendar_connect_failed", extra={"code": exc.code})
        return exc.code, return_to
    primary = next((c for c in calendars if c["primary"]), None)
    email = primary["id"] if primary and "@" in primary["id"] else ""
    with transaction.atomic():
        current = CalendarConnection.objects.select_for_update().filter(user=user).first()
        if current is not None and email and current.account_email == email:
            connection = _reconnect(current, tokens, calendars)
        else:
            if current is not None:
                _replace(current)
            connection = _create(user, email, tokens, calendars)
        record(AuditAction.CALENDAR_CONNECT, user=user, request=request)
    from integrations.tasks import sync_calendar_connection

    transaction.on_commit(lambda: sync_calendar_connection.delay(str(connection.id)))
    return "connected", return_to


def _create(user: Any, email: str, tokens: Any, calendars: list[dict]) -> CalendarConnection:
    connection = CalendarConnection.objects.create(
        user=user,
        account_email=email,
        access_token=crypto.encrypt(tokens.access_token),
        refresh_token=crypto.encrypt(tokens.refresh_token) if tokens.refresh_token else "",
        token_expires_at=tokens.expires_at,
        scopes=tokens.scopes,
    )
    for calendar in calendars:
        _new_source(connection, calendar, included=calendar["primary"])
    return connection


def _new_source(connection: CalendarConnection, calendar: dict, included: bool) -> None:
    CalendarSource.objects.create(
        user=connection.user,
        connection=connection,
        external_id=calendar["id"],
        name=calendar["name"],
        color=calendar["color"],
        is_primary=calendar["primary"],
        included=included,
    )


def _reconnect(
    connection: CalendarConnection, tokens: Any, calendars: list[dict]
) -> CalendarConnection:
    """Same Google account: new tokens, every choice, series and link kept (flow 12, decision 1)."""
    connection.access_token = crypto.encrypt(tokens.access_token)
    if tokens.refresh_token:
        connection.refresh_token = crypto.encrypt(tokens.refresh_token)
    connection.token_expires_at = tokens.expires_at
    connection.scopes = tokens.scopes
    connection.status = CalendarStatus.ACTIVE
    connection.last_error = ""
    connection.save()
    sources = {s.external_id: s for s in connection.sources.all()}
    for calendar in calendars:
        source = sources.pop(calendar["id"], None)
        if source is None:
            _new_source(connection, calendar, included=False)
            continue
        source.name = calendar["name"]
        source.color = calendar["color"]
        source.is_primary = calendar["primary"]
        source.save(update_fields=["name", "color", "is_primary", "updated_at"])
    for gone in sources.values():  # calendars the account no longer has
        lost = list(gone.series.values_list("id", flat=True))
        with changing_events(connection.user, lost):
            break_links(connection.user, lost)
            gone.delete()
    return connection


def _replace(connection: CalendarConnection) -> None:
    """Another Google account: the old links break (R14) before the old cache goes."""
    from integrations.models import CalendarEventSeries

    series = list(
        CalendarEventSeries.objects.filter(source__connection=connection).values_list(
            "id", flat=True
        )
    )
    _revoke(connection)
    with changing_events(connection.user, series):
        connection.delete()
    break_links(connection.user, series)


def access_token(connection: CalendarConnection) -> str:
    """A valid access token, refreshed server-side when it is about to expire."""
    if connection.token_expires_at and connection.token_expires_at > timezone.now() + timedelta(
        minutes=2
    ):
        return crypto.decrypt(connection.access_token)
    if not connection.refresh_token:
        raise ProviderError("invalid_grant")
    tokens = get_provider().refresh(crypto.decrypt(connection.refresh_token))
    connection.access_token = crypto.encrypt(tokens.access_token)
    if tokens.refresh_token:
        connection.refresh_token = crypto.encrypt(tokens.refresh_token)
    connection.token_expires_at = tokens.expires_at
    connection.save(
        update_fields=["access_token", "refresh_token", "token_expires_at", "updated_at"]
    )
    return tokens.access_token


def _revoke(connection: CalendarConnection) -> None:
    try:
        token = crypto.decrypt(connection.refresh_token or connection.access_token)
        get_provider().revoke(token)
    except Exception:  # best effort: the connection is deleted anyway
        logger.warning("calendar_revoke_failed")


def disconnect(user: Any, request: HttpRequest | None = None) -> bool:
    connection = CalendarConnection.objects.filter(user=user).first()
    if connection is None:
        return False
    _revoke(connection)
    from integrations.models import CalendarEventSeries

    series_ids = list(
        CalendarEventSeries.objects.filter(source__connection=connection).values_list(
            "id", flat=True
        )
    )
    with transaction.atomic():
        with changing_events(user, series_ids):
            connection.delete()
        break_links(user, series_ids)
        record(AuditAction.CALENDAR_DISCONNECT, user=user, request=request)
    return True


def revoke_for_user(user: Any) -> None:
    """Purge hook: revoke and drop the connection."""
    for connection in CalendarConnection.objects.filter(user=user):
        _revoke(connection)
        connection.delete()


def end_connection_on_deletion(user: Any) -> None:
    """Account deletion hook: revoke the tokens at once and break the links (R14).

    The habits keep `link_type = calendar` and their history, so an account
    whose deletion is cancelled shows the broken link state until the user
    connects Google Calendar again.
    """
    from integrations.models import CalendarEventSeries

    for connection in CalendarConnection.objects.filter(user=user):
        _revoke(connection)
        series_ids = list(
            CalendarEventSeries.objects.filter(source__connection=connection).values_list(
                "id", flat=True
            )
        )
        with transaction.atomic():
            with changing_events(user, series_ids):
                connection.delete()
            break_links(user, series_ids)


def rotate_tokens() -> int:
    count = 0
    for connection in CalendarConnection.objects.all():
        connection.access_token = crypto.rotate(connection.access_token)
        if connection.refresh_token:
            connection.refresh_token = crypto.rotate(connection.refresh_token)
        connection.save(update_fields=["access_token", "refresh_token", "updated_at"])
        count += 1
    return count
