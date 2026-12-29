from django.apps import AppConfig


class NotificationsConfig(AppConfig):
    name = "notifications"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from django.db.models.signals import post_delete

        from core import registry
        from integrations.signals import calendar_link_broken, calendar_sync_error
        from notifications.models import Notification
        from notifications.services import receivers
        from tracking.signals import (
            horizon_closed,
            limit_proposed,
            milestone_achieved,
            milestone_revoked,
            streak_checked,
        )

        milestone_achieved.connect(receivers.on_milestone, dispatch_uid="notify-milestone")
        milestone_revoked.connect(
            receivers.on_milestone_revoked, dispatch_uid="notify-milestone-revoked"
        )
        horizon_closed.connect(receivers.on_horizon_closed, dispatch_uid="notify-horizon-closed")
        limit_proposed.connect(receivers.on_limit_proposed, dispatch_uid="notify-limit-proposed")
        streak_checked.connect(receivers.on_streak_checked, dispatch_uid="notify-streak-lost")
        post_delete.connect(
            _tombstone, sender=Notification, weak=False, dispatch_uid="tomb-notification"
        )
        registry.register_cleaner(receivers.purge_read_notifications)
        calendar_link_broken.connect(receivers.on_link_broken, dispatch_uid="notify-link-broken")
        calendar_sync_error.connect(receivers.on_sync_error, dispatch_uid="notify-sync-error")
        registry.register_exporter("notifications", receivers.export_notifications)
        registry.register_exporter("milestones", receivers.export_milestones)


def _tombstone(sender, instance, origin=None, **kwargs) -> None:
    from tracking.services.sync import record_tombstone

    record_tombstone(instance.user_id, "notification", instance.id, origin)
