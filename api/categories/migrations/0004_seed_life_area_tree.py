from django.db import migrations

from categories.services.tree import seed_tree


def seed(apps, schema_editor):
    seed_tree(
        apps.get_model("categories", "LifeArea"),
        apps.get_model("categories", "LifeCategory"),
        apps.get_model("categories", "Subcategory"),
        apps.get_model("categories", "UnitSuggestion"),
    )


class Migration(migrations.Migration):

    dependencies = [("categories", "0003_create_life_area_tree")]

    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
