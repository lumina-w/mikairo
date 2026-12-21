from typing import Any

from django.apps import AppConfig


class GoalsConfig(AppConfig):
    name = "goals"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from django.db.models.signals import post_delete

        from core import registry
        from goals.models import MetricReading
        from goals.services.export import export_goal_metrics, export_goals, export_metric_readings
        from tracking.signals import habit_evaluated, user_evaluated

        registry.register_exporter("goals", export_goals)
        registry.register_exporter("goal_metrics", export_goal_metrics)
        registry.register_exporter("metric_readings", export_metric_readings)
        habit_evaluated.connect(_on_habit_evaluated, dispatch_uid="goals-process-metrics")
        user_evaluated.connect(_on_user_evaluated, dispatch_uid="goals-closing")
        post_delete.connect(
            _reading_deleted, sender=MetricReading, dispatch_uid="tomb-metric_reading"
        )


def _on_habit_evaluated(sender: Any, habit: Any, **kwargs: Any) -> None:
    from goals.services.progress import refresh_for_habit

    refresh_for_habit(habit)


def _on_user_evaluated(sender: Any, user: Any, now: Any, **kwargs: Any) -> None:
    from goals.services.closing import close_due_goals

    close_due_goals(user, now)


def _reading_deleted(sender: Any, instance: Any, origin: Any = None, **kwargs: Any) -> None:
    from tracking.services.sync import record_tombstone

    record_tombstone(instance.user_id, "metric_reading", instance.id, origin)
