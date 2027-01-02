from django.apps import AppConfig


class IntegrationsConfig(AppConfig):
    name = "integrations"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from core import registry
        from integrations.selectors.calendar import event_days, started_blocks
        from integrations.services.export import (
            export_calendars,
            export_connections,
            export_event_series,
            export_events,
        )
        from integrations.services.links import overlapping_habit, validate_calendar_link
        from integrations.services.oauth import end_connection_on_deletion, revoke_for_user

        registry.register_calendar_link_validator(validate_calendar_link)
        registry.register_calendar_overlap_finder(overlapping_habit)
        registry.register_event_day_provider(event_days)
        registry.register_started_block_provider(started_blocks)
        registry.register_deletion_hook(end_connection_on_deletion)
        registry.register_purger(revoke_for_user)
        registry.register_exporter("calendar_connections", export_connections)
        registry.register_exporter("calendars", export_calendars)
        registry.register_exporter("calendar_event_series", export_event_series)
        registry.register_exporter("calendar_events", export_events)
