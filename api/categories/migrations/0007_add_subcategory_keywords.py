import django.contrib.postgres.fields
from django.db import migrations, models

from categories.services.tree import seed_tree


def seed(apps, schema_editor):
    seed_tree(
        apps.get_model("categories", "LifeArea"),
        apps.get_model("categories", "LifeCategory"),
        apps.get_model("categories", "Subcategory"),
        apps.get_model("categories", "UnitSuggestion"),
    )


class Migration(migrations.Migration):

    dependencies = [("categories", "0006_delete_category")]

    operations = [
        migrations.AddField(
            model_name="subcategory",
            name="keywords_es",
            field=django.contrib.postgres.fields.ArrayField(
                base_field=models.CharField(max_length=30), blank=True, default=list, size=None
            ),
        ),
        migrations.AddField(
            model_name="subcategory",
            name="keywords_en",
            field=django.contrib.postgres.fields.ArrayField(
                base_field=models.CharField(max_length=30), blank=True, default=list, size=None
            ),
        ),
        migrations.RunPython(seed, migrations.RunPython.noop),
    ]
