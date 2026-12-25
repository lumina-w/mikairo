from typing import Any

from django.apps import AppConfig


class FocusConfig(AppConfig):
    name = "focus"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from django.db.models.signals import pre_delete

        from core import registry
        from focus.models import FocusPreset
        from focus.services.backlog import export_backlog_items, export_backlog_stages
        from focus.services.plans import export_plan_items
        from focus.services.presets import export_presets
        from focus.services.sessions import export_sessions, session_values
        from integrations.models import CalendarEventInstance

        pre_delete.connect(
            _detach_sessions("event_instance"),
            sender=CalendarEventInstance,
            weak=False,
            dispatch_uid="focus-detach-event-instance",
        )
        pre_delete.connect(
            _detach_sessions("preset"),
            sender=FocusPreset,
            weak=False,
            dispatch_uid="focus-detach-preset",
        )
        registry.register_session_value_provider(session_values)
        registry.register_exporter("focus_sessions", export_sessions)
        registry.register_exporter("focus_presets", export_presets)
        registry.register_exporter("backlog_stages", export_backlog_stages)
        registry.register_exporter("backlog_items", export_backlog_items)
        registry.register_exporter("session_plan_items", export_plan_items)


def _detach_sessions(field: str) -> Any:
    """The SET_NULL of a removed block or preset, with a new `change_seq`, so
    devices drop the reference too (a plain cascade skips `change_seq`)."""

    def receiver(sender: Any, instance: Any, origin: Any = None, **kwargs: Any) -> None:
        from core.models import is_account_delete, update_with_change_seq
        from focus.models import FocusSession

        if is_account_delete(origin):
            return  # the whole account goes, sessions included
        update_with_change_seq(FocusSession.objects.filter(**{field: instance}), **{field: None})

    return receiver
