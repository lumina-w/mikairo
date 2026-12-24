from typing import Any

from django.utils.translation import gettext_lazy as _
from rest_framework.exceptions import NotFound
from rest_framework.pagination import CursorPagination, PageNumberPagination
from rest_framework.request import Request

from core.errors import ApiError, ErrorCode


class PagePagination(PageNumberPagination):
    """Small lists: `page` and `page_size` (max 100)."""

    page_size = 50
    page_size_query_param = "page_size"
    max_page_size = 100

    def get_paginated_response_schema(self, schema: dict[str, Any]) -> dict[str, Any]:
        out = super().get_paginated_response_schema(schema)
        out["required"] = ["count", "next", "previous", "results"]
        return out


class StandardCursorPagination(CursorPagination):
    """Large lists: opaque `cursor` and `limit` (max 200)."""

    page_size = 50
    page_size_query_param = "limit"
    max_page_size = 200
    ordering = ("-created_at", "-id")

    def decode_cursor(self, request: Request) -> Any:
        """DRF answers a bad cursor with 404; the contract says `400 invalid_cursor`."""
        try:
            return super().decode_cursor(request)
        except NotFound as exc:
            raise ApiError(400, ErrorCode.INVALID_CURSOR, _("The cursor is not valid.")) from exc

    def get_paginated_response_schema(self, schema: dict[str, Any]) -> dict[str, Any]:
        out = super().get_paginated_response_schema(schema)
        out["required"] = ["next", "previous", "results"]
        return out
