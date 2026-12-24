"""One id per request: in its logs, in its problem details and in the `X-Request-ID` header.

A person who reports a failure quotes it, and support finds the request in the logs with it.
The id is always generated here: a client-sent `X-Request-ID` is ignored, so nobody can plant
an id in someone else's log lines. The internal APIs keep their own id (`commercial/problems.py`).
"""

import contextvars
import logging
import uuid
from collections.abc import Callable

from django.http import HttpRequest, HttpResponse

REQUEST_ID_HEADER = "X-Request-ID"

_current: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="")


def current_request_id() -> str:
    """The id of the request being served, or `""` outside a request (Celery, commands)."""
    return _current.get()


class RequestIdMiddleware:
    def __init__(self, get_response: Callable[[HttpRequest], HttpResponse]) -> None:
        self.get_response = get_response

    def __call__(self, request: HttpRequest) -> HttpResponse:
        request_id = str(uuid.uuid4())
        request.request_id = request_id  # type: ignore[attr-defined]
        token = _current.set(request_id)
        try:
            response = self.get_response(request)
        finally:
            _current.reset(token)
        response.headers.setdefault(REQUEST_ID_HEADER, request_id)
        return response


class RequestIdFilter(logging.Filter):
    """Adds `request_id` to every log record written while a request is served."""

    def filter(self, record: logging.LogRecord) -> bool:
        if not getattr(record, "request_id", None):
            request_id = _current.get()
            if request_id:
                record.request_id = request_id
        return True
