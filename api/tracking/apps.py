from django.apps import AppConfig


class TrackingConfig(AppConfig):
    name = "tracking"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from django.db.models.signals import post_delete

        from core import registry
        from focus.models import FocusPreset
        from habits.models import HabitHorizon, Reminder
        from tracking.models import PeriodResult
        from tracking.services.export import (
            export_logs,
            export_period_results,
            export_stopwatch_runs,
        )
        from tracking.services.sync import record_tombstone

        def tombstone(entity: str):
            def receiver(sender, instance, origin=None, **kwargs):
                record_tombstone(instance.user_id, entity, instance.id, origin)

            return receiver

        for model, entity in (
            (Reminder, "reminder"),
            (FocusPreset, "focus_preset"),
            (PeriodResult, "period_result"),
            (HabitHorizon, "habit_horizon"),
        ):
            post_delete.connect(
                tombstone(entity), sender=model, weak=False, dispatch_uid=f"tomb-{entity}"
            )
        registry.register_exporter("habit_logs", export_logs)
        registry.register_exporter("period_results", export_period_results)
        registry.register_exporter("stopwatch_runs", export_stopwatch_runs)
