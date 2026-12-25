from django.apps import AppConfig


class TrackingConfig(AppConfig):
    name = "tracking"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from django.db.models.signals import post_delete, pre_delete

        from core import registry
        from focus.models import FocusPreset
        from habits.models import HabitHorizon, Reminder
        from tracking.models import HabitLog, PeriodResult
        from tracking.services.export import (
            export_logs,
            export_period_results,
            export_stopwatch_runs,
        )
        from tracking.services.sync import record_tombstone

        pre_delete.connect(
            _detach_stopwatch_run, sender=HabitLog, weak=False, dispatch_uid="detach-stopwatch-log"
        )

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


def _detach_stopwatch_run(sender, instance, origin=None, **kwargs) -> None:
    """A purged log leaves its stopwatch run without a log, with a new `change_seq`."""
    from core.models import is_account_delete, update_with_change_seq
    from tracking.models import StopwatchRun

    if is_account_delete(origin):
        return
    update_with_change_seq(StopwatchRun.objects.filter(log=instance), log=None)
