from typing import Any

from django.apps import AppConfig


class PlansConfig(AppConfig):
    name = "plans"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from django.db.models.signals import post_delete

        from core import registry
        from plans.models import SavingsMovement
        from plans.services import export

        registry.register_exporter("task_stages", export.export_task_stages)
        registry.register_exporter("tasks", export.export_tasks)
        registry.register_exporter("routines", export.export_routines)
        registry.register_exporter("routine_marks", export.export_routine_marks)
        registry.register_exporter("savings_plans", export.export_savings_plans)
        registry.register_exporter("savings_movements", export.export_savings_movements)
        post_delete.connect(
            _movement_deleted, sender=SavingsMovement, dispatch_uid="tomb-savings_movement"
        )


def _movement_deleted(sender: Any, instance: Any, origin: Any = None, **kwargs: Any) -> None:
    from tracking.services.sync import record_tombstone

    record_tombstone(instance.user_id, "savings_movement", instance.id, origin)
