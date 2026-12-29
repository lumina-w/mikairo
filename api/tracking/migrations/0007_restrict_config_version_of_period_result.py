import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("habits", "0012_restrict_subcategory_of_habit"),
        ("tracking", "0006_add_period_result_coins"),
    ]

    operations = [
        migrations.AlterField(
            model_name="periodresult",
            name="config_version",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.RESTRICT,
                related_name="+",
                to="habits.habitconfigversion",
            ),
        ),
    ]
