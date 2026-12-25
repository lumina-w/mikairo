from django.apps import AppConfig


class ReportsConfig(AppConfig):
    name = "reports"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from core import registry
        from focus.signals import session_changed
        from goals.signals import goal_closed
        from reports.services import reports
        from tracking.signals import period_evaluated, user_evaluated

        user_evaluated.connect(reports.on_user_evaluated, dispatch_uid="report-close")
        period_evaluated.connect(reports.on_period_evaluated, dispatch_uid="report-refresh")
        session_changed.connect(reports.on_session_changed, dispatch_uid="report-session")
        goal_closed.connect(reports.on_goal_closed, dispatch_uid="report-goal")
        registry.register_exporter("reports", reports.export_reports)
