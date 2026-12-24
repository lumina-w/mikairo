from django.apps import AppConfig


class CategoriesConfig(AppConfig):
    name = "categories"
    default_auto_field = "django.db.models.BigAutoField"

    def ready(self) -> None:
        from categories.services.export import export_labels, export_subcategories
        from core import registry

        registry.register_exporter("subcategories", export_subcategories)
        registry.register_exporter("labels", export_labels)
