import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("categories", "0007_add_subcategory_keywords"),
        ("habits", "0011_add_any_day_monthly_mode"),
    ]

    operations = [
        migrations.AlterField(
            model_name="habit",
            name="subcategory",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.RESTRICT,
                related_name="habits",
                to="categories.subcategory",
            ),
        ),
    ]
