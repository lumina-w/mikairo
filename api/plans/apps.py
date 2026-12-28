from django.apps import AppConfig


class PlansConfig(AppConfig):
    name = "plans"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from core import registry
        from plans.services import export

        registry.register_exporter("task_stages", export.export_task_stages)
        registry.register_exporter("tasks", export.export_tasks)
        registry.register_exporter("routines", export.export_routines)
        registry.register_exporter("routine_marks", export.export_routine_marks)
