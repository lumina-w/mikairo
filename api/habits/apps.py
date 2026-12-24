from django.apps import AppConfig


class HabitsConfig(AppConfig):
    name = "habits"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from core import registry
        from habits.services.export import (
            export_archived_ranges,
            export_habits,
            export_horizons,
            export_reminders,
            export_rule_versions,
        )

        registry.register_exporter("habits", export_habits)
        registry.register_exporter("reminders", export_reminders)
        registry.register_exporter("habit_rule_versions", export_rule_versions)
        registry.register_exporter("habit_horizons", export_horizons)
        registry.register_exporter("habit_archived_ranges", export_archived_ranges)
