from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("notifications", "0005_add_flow_18_types"),
    ]

    operations = [
        migrations.AlterField(
            model_name="notification",
            name="type",
            field=models.CharField(
                choices=[
                    ("milestone", "milestone"),
                    ("report_ready", "report_ready"),
                    ("calendar_sync_error", "calendar_sync_error"),
                    ("calendar_link_broken", "calendar_link_broken"),
                    ("goal_closed", "goal_closed"),
                    ("goal_progress", "goal_progress"),
                    ("habit_horizon_closed", "habit_horizon_closed"),
                    ("limit_proposal", "limit_proposal"),
                    ("export_ready", "export_ready"),
                ],
                max_length=24,
            ),
        ),
    ]
