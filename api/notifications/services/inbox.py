from typing import Any

from django.utils import timezone

from core.models import update_with_change_seq
from notifications.models import Notification
from tracking.models import Milestone


def read_notification(notification: Notification) -> Notification:
    if notification.read_at is None:
        notification.read_at = timezone.now()
        notification.save(update_fields=["read_at", "updated_at"])
    return notification


def read_all_notifications(user: Any) -> int:
    now = timezone.now()
    unread = Notification.objects.filter(user=user, read_at__isnull=True)
    return update_with_change_seq(unread, read_at=now, updated_at=now)


def see_milestone(milestone: Milestone) -> Milestone:
    if milestone.seen_at is None:
        milestone.seen_at = timezone.now()
        milestone.save(update_fields=["seen_at", "updated_at"])
    return milestone
