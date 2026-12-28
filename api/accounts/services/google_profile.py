"""What a new account takes from Google (flow 01): the name and the birth date.

Google sends the name with the sign-in. The birth date needs its own scope
(`GOOGLE_OAUTH_BIRTHDAY_ENABLED`) and one People API call during the callback;
whatever goes wrong there leaves the date missing and never blocks the sign-in.
"""

import logging
from datetime import date
from typing import Any

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

BIRTHDAYS_URL = "https://people.googleapis.com/v1/people/me"
BIRTH_DATE_KEY = "birth_date"
NAME_MAX_LENGTH = 80


def google_name(extra_data: dict[str, Any]) -> str:
    name = extra_data.get("name")
    return name.strip()[:NAME_MAX_LENGTH].strip() if isinstance(name, str) else ""


def _full_date(birthday: dict[str, Any]) -> date | None:
    """The date of one People API birthday; None without a year, which Google may hide."""
    value = birthday.get("date") or {}
    try:
        return date(value["year"], value["month"], value["day"])
    except (KeyError, TypeError, ValueError):
        return None


def pick_birth_date(payload: Any) -> date | None:
    """The date of the Google account first, then the primary one, then any full date."""
    birthdays = payload.get("birthdays") if isinstance(payload, dict) else None
    found: list[tuple[bool, bool, date]] = []
    for birthday in birthdays if isinstance(birthdays, list) else []:
        if not isinstance(birthday, dict) or (day := _full_date(birthday)) is None:
            continue
        metadata = birthday.get("metadata") or {}
        from_account = (metadata.get("source") or {}).get("type") == "ACCOUNT"
        found.append((from_account, bool(metadata.get("primary")), day))
    return max(found, key=lambda item: item[:2])[2] if found else None


def fetch_birth_date(access_token: str, session: requests.Session) -> date | None:
    """Read the birth date once. The log says that it failed, never whose or what."""
    if not settings.GOOGLE_OAUTH_BIRTHDAY_ENABLED:
        return None
    try:
        response = session.get(
            BIRTHDAYS_URL,
            params={"personFields": "birthdays"},
            headers={"Authorization": f"Bearer {access_token}"},
        )
        if not response.ok:
            # 403 when the person refused the scope.
            logger.info("google_birth_date_unavailable", extra={"status": response.status_code})
            return None
        return pick_birth_date(response.json())
    except (requests.RequestException, ValueError):
        logger.warning("google_birth_date_failed")
        return None
