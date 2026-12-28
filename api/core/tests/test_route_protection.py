"""Every route answers an anonymous caller with 401 or 403, except the public allowlist.

The test walks the URLconf, so a new view that forgets its permission fails CI.
"""

import re
from collections.abc import Iterator
from typing import Any

import pytest
from django.urls import URLPattern, URLResolver, get_resolver

from commercial.authentication import ServiceAssertionAuthentication

pytestmark = pytest.mark.django_db

# Routes an anonymous caller may reach by design (security-requirements.md SR-1).
PUBLIC = {
    "api/v1/health",
    "api/v1/meta/enums",
    "api/v1/auth/csrf",
    "api/v1/auth/restore",
}
PUBLIC_PREFIXES = (
    "api/v1/public/",  # product catalog (ADR 0016)
    "api/v1/auth/browser/",  # allauth headless: login, signup, reset
    "api/v1/auth/accounts/",  # allauth Google OAuth redirect
)
PLACEHOLDERS = {
    "quarter": "1",
    "uuid": "00000000-0000-0000-0000-000000000000",
    "isodate": "2026-12-21",
    "str": "week",
    "int": "2027",
}
METHODS = ("get", "post", "put", "patch", "delete")


def _walk(resolver: URLResolver, prefix: str = "") -> Iterator[tuple[str, Any]]:
    for pattern in resolver.url_patterns:
        route = prefix + str(pattern.pattern)
        if isinstance(pattern, URLResolver):
            yield from _walk(pattern, route)
        elif isinstance(pattern, URLPattern):
            yield route, getattr(pattern.callback, "cls", None)


def _routes(prefix: str) -> list[tuple[str, Any]]:
    return [(route, view) for route, view in _walk(get_resolver()) if route.startswith(prefix)]


def _is_public(route: str) -> bool:
    return route in PUBLIC or route.startswith(PUBLIC_PREFIXES)


def _url(route: str) -> str:
    def fill(match: re.Match) -> str:
        return PLACEHOLDERS[match.group(1)]

    return "/" + re.sub(r"<(\w+):\w+>", fill, route)


PRIVATE = [(route, view) for route, view in _routes("api/v1/") if not _is_public(route)]


def test_the_walk_finds_the_api():
    assert len(PRIVATE) > 70


@pytest.mark.parametrize(("route", "view"), PRIVATE, ids=[r for r, _ in PRIVATE])
def test_private_routes_refuse_anonymous_callers(api_client, route, view):
    assert view is not None, f"{route} is not a DRF view"
    methods = [m for m in METHODS if hasattr(view, m)]
    assert methods, route
    for method in methods:
        response = getattr(api_client, method)(_url(route), {}, format="json")
        assert response.status_code in (401, 403), f"{method.upper()} {route}"


@pytest.mark.parametrize("prefix", ["internal/commercial/v1/", "internal/catalog/v1/"])
def test_internal_routes_use_the_service_assertion(prefix):
    routes = _routes(prefix)
    assert routes
    for route, view in routes:
        assert view.authentication_classes == [ServiceAssertionAuthentication], route
