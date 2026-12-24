from django.db import migrations, models


def convert_milestone_payloads(apps, schema_editor):
    # Flow 18 decision 1: notices of dropped milestones go with them; the rest
    # carry `threshold` and `threshold_unit` instead of `threshold_days`.
    Notification = apps.get_model("notifications", "Notification")
    Milestone = apps.get_model("tracking", "Milestone")
    kept = {str(pk) for pk in Milestone.objects.values_list("id", flat=True)}
    for notice in Notification.objects.filter(type="milestone"):
        payload = dict(notice.payload)
        if payload.get("milestone_id") not in kept:
            notice.delete()
            continue
        if "threshold_days" in payload:
            payload["threshold"] = payload.pop("threshold_days")
            payload["threshold_unit"] = "days"
            notice.payload = payload
            notice.save(update_fields=["payload"])


class Migration(migrations.Migration):
    dependencies = [
        ("notifications", "0004_replace_weekly_report_with_report_ready"),
        ("tracking", "0005_milestone_threshold_by_unit"),
    ]

    operations = [
        migrations.RunPython(convert_milestone_payloads, migrations.RunPython.noop),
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
                ],
                max_length=24,
            ),
        ),
    ]
