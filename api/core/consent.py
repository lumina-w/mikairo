"""The sensitive data consent gate (flow 05, decision 4).

While the consent is withdrawn the account keeps everything it has, but new
sensitive data is refused: habits, logs, focus sessions, stopwatch runs, plan
rows, goals and their metrics, metric readings, the vision and its action
plans. Reading, closing and archiving a goal, deleting, the export and the
account deletion keep working.
"""

from collections.abc import Callable
from functools import wraps
from typing import Any

from django.utils.translation import gettext_lazy as _
from rest_framework.request import Request
from rest_framework.response import Response

from core.errors import ApiError, ErrorCode


def ensure_sensitive_consent(user: Any) -> None:
    if user.sensitive_data_consent_at is None:
        raise ApiError(
            422,
            ErrorCode.SENSITIVE_CONSENT_REQUIRED,
            _("Give the sensitive data consent again to add or change this."),
        )


def requires_sensitive_consent(method: Callable[..., Response]) -> Callable[..., Response]:
    """Decorate a view method that writes sensitive data. Outermost, so a
    refused request never reaches the idempotency store."""

    @wraps(method)
    def wrapper(view: Any, request: Request, *args: Any, **kwargs: Any) -> Response:
        ensure_sensitive_consent(request.user)
        return method(view, request, *args, **kwargs)

    return wrapper
