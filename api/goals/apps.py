from django.apps import AppConfig


class GoalsConfig(AppConfig):
    name = "goals"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from core import registry
        from goals.services.export import export_goal_metrics, export_goals, export_metric_readings

        registry.register_exporter("goals", export_goals)
        registry.register_exporter("goal_metrics", export_goal_metrics)
        registry.register_exporter("metric_readings", export_metric_readings)
