import logging
from pathlib import Path

from django.utils import timezone

from accounts.models import DataExport, ExportStatus
from core.enums import NotificationType
from notifications.models import Notification

logger = logging.getLogger(__name__)


def purge_expired_exports() -> int:
    """Delete files of expired exports and mark the rows `expired`."""
    count = 0
    for export in DataExport.objects.filter(
        status=ExportStatus.READY, expires_at__lt=timezone.now()
    ):
        if export.file_path:
            Path(export.file_path).unlink(missing_ok=True)
        export.status = ExportStatus.EXPIRED
        export.file_path = ""
        export.save(update_fields=["status", "file_path", "updated_at"])
        # One by one, so each removal reaches the devices as a sync tombstone.
        for notice in Notification.objects.filter(
            user_id=export.user_id,
            type=NotificationType.EXPORT_READY,
            payload__export_id=str(export.id),
        ):
            notice.delete()
        count += 1
    return count
