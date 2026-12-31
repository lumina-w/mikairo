from typing import Any

from django.apps import AppConfig


class VisionConfig(AppConfig):
    name = "vision"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from core import registry
        from tracking.signals import habit_evaluated, user_evaluated
        from vision.services import export

        registry.register_exporter("visions", export.export_visions)
        registry.register_exporter("objectives", export.export_objectives)
        registry.register_exporter("objective_readings", export.export_readings)
        registry.register_exporter("checkpoints", export.export_checkpoints)
        registry.register_exporter("objective_reviews", export.export_reviews)
        registry.register_exporter("objective_images", export.export_image_texts)
        registry.register_file_exporter(export.export_images)
        habit_evaluated.connect(_on_habit_evaluated, dispatch_uid="vision-habit-total")
        user_evaluated.connect(_on_user_evaluated, dispatch_uid="vision-closing")


def _on_habit_evaluated(sender: Any, habit: Any, **kwargs: Any) -> None:
    from vision.services.progress import refresh_for_habit

    refresh_for_habit(habit)


def _on_user_evaluated(sender: Any, user: Any, now: Any, **kwargs: Any) -> None:
    from core.time import local_today
    from vision.services.checkpoints import close_due_checkpoints, notify_windows
    from vision.services.reviews import notify_review

    today = local_today(user, now)
    close_due_checkpoints(user, today, now)
    notify_windows(user, today)
    notify_review(user, today)
