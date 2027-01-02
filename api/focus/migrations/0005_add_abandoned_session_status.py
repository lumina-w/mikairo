from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("focus", "0004_add_session_plans"),
    ]

    operations = [
        migrations.AlterField(
            model_name="focussession",
            name="status",
            field=models.CharField(
                choices=[
                    ("in_progress", "in_progress"),
                    ("completed", "completed"),
                    ("interrupted", "interrupted"),
                    ("abandoned", "abandoned"),
                ],
                max_length=12,
            ),
        ),
    ]
