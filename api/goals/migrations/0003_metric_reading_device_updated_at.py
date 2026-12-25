import django.utils.timezone
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("goals", "0002_add_goal_closing_and_reading_days"),
    ]

    operations = [
        migrations.AlterField(
            model_name="metricreading",
            name="updated_at",
            field=models.DateTimeField(default=django.utils.timezone.now),
        ),
    ]
