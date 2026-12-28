from django.apps import AppConfig


class AccountsConfig(AppConfig):
    name = "accounts"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from accounts import signals  # noqa: F401
        from accounts.services.consent import export_consent_events, export_week_starts
        from accounts.services.email_change import purge_expired_email_changes
        from accounts.services.export import export_profile
        from accounts.services.exports_cleanup import purge_expired_exports
        from accounts.services.onboarding import export_onboarding_answers
        from core import registry

        registry.register_exporter("profile", export_profile)
        registry.register_exporter("onboarding_answers", export_onboarding_answers)
        registry.register_exporter("consent_events", export_consent_events)
        registry.register_exporter("week_starts", export_week_starts)
        registry.register_cleaner(purge_expired_exports)
        registry.register_cleaner(purge_expired_email_changes)
