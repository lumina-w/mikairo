from django.apps import AppConfig


class CoreConfig(AppConfig):
    name = "core"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from core import registry, schema  # noqa: F401  (schema registers the extension)
        from core.audit import purge_old_audit_logs

        registry.register_cleaner(purge_old_audit_logs)
