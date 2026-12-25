from django.db import migrations, models


def drop_non_daily_milestones(apps, schema_editor):
    # Flow 18 decision 1: milestones of weekly to quarterly habits were counted in
    # days; they are dropped and the next evaluation grants them in their unit.
    Milestone = apps.get_model("tracking", "Milestone")
    Milestone.objects.exclude(habit__frequency="daily").delete()


class Migration(migrations.Migration):
    dependencies = [
        ("habits", "0008_add_habit_goal"),
        ("tracking", "0004_remove_import_log_source"),
    ]

    operations = [
        migrations.RemoveConstraint(model_name="milestone", name="uniq_milestone_per_streak"),
        migrations.RenameField(model_name="milestone", old_name="threshold_days", new_name="threshold"),
        migrations.AddField(
            model_name="milestone",
            name="threshold_unit",
            field=models.CharField(
                choices=[("days", "days"), ("weeks", "weeks"), ("months", "months")],
                default="days",
                max_length=6,
            ),
        ),
        migrations.RunPython(drop_non_daily_milestones, migrations.RunPython.noop),
        migrations.AddConstraint(
            model_name="milestone",
            constraint=models.UniqueConstraint(
                fields=("habit", "threshold_unit", "threshold", "streak_started_on"),
                name="uniq_milestone_per_streak",
            ),
        ),
    ]
