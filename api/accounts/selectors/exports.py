"""Read queries of the data exports (flow 05)."""

from typing import Any

from accounts.models import DataExport


def latest_export(user: Any) -> DataExport | None:
    """The person's newest export, whatever its status."""
    return DataExport.objects.filter(user=user).order_by("-created_at").first()
