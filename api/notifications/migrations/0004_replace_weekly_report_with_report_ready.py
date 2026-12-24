from django.db import migrations, models


def drop_weekly_report_notifications(apps, schema_editor):
    # Their reports are dropped with WeeklyReport (flow 17 decision 1).
    apps.get_model("notifications", "Notification").objects.filter(type="weekly_report").delete()


class Migration(migrations.Migration):
    dependencies = [
        ("notifications", "0003_add_goal_closed_type"),
    ]

    operations = [
        migrations.RunPython(drop_weekly_report_notifications, migrations.RunPython.noop),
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
                ],
                max_length=24,
            ),
        ),
    ]
