from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("habits", "0008_add_habit_goal"),
    ]

    operations = [
        migrations.AddField(
            model_name="habithorizon",
            name="bonus",
            field=models.CharField(
                blank=True,
                choices=[("freeze", "freeze"), ("coins", "coins")],
                max_length=6,
                null=True,
            ),
        ),
    ]
