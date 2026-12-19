from django.apps import AppConfig


class GamificationConfig(AppConfig):
    name = "gamification"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from core import registry
        from gamification.services.coins import (
            export_freezes,
            export_goal_locks,
            export_transactions,
            on_horizon_closing,
            on_period_evaluated,
        )
        from tracking.signals import horizon_closing, period_evaluated

        period_evaluated.connect(on_period_evaluated, dispatch_uid="gamification-coins")
        horizon_closing.connect(on_horizon_closing, dispatch_uid="gamification-horizon-bonus")
        registry.register_exporter("coin_transactions", export_transactions)
        registry.register_exporter("streak_freezes", export_freezes)
        registry.register_exporter("goal_locks", export_goal_locks)
