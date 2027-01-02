from django.apps import AppConfig


class HabitsConfig(AppConfig):
    name = "habits"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from core import registry
        from habits.services.calendar_days import purge_lost_blocks
        from habits.services.export import (
            export_archived_ranges,
            export_calendar_days,
            export_habits,
            export_horizons,
            export_lost_blocks,
            export_reminders,
            export_rule_versions,
        )

        registry.register_exporter("habits", export_habits)
        registry.register_exporter("reminders", export_reminders)
        registry.register_exporter("habit_rule_versions", export_rule_versions)
        registry.register_exporter("habit_horizons", export_horizons)
        registry.register_exporter("habit_archived_ranges", export_archived_ranges)
        registry.register_exporter("habit_calendar_days", export_calendar_days)
        registry.register_exporter("habit_lost_blocks", export_lost_blocks)
        registry.register_cleaner(purge_lost_blocks)
