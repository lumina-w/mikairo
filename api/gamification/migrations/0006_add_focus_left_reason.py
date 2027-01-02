from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("gamification", "0005_goal_lock_horizon_choices"),
    ]

    operations = [
        migrations.AlterField(
            model_name="cointransaction",
            name="reason",
            field=models.CharField(
                choices=[
                    ("habit_minimum", "habit_minimum"),
                    ("habit_partial", "habit_partial"),
                    ("habit_target", "habit_target"),
                    ("habit_failed", "habit_failed"),
                    ("horizon_bonus", "horizon_bonus"),
                    ("freeze_purchase", "freeze_purchase"),
                    ("goal_lock_repurchase", "goal_lock_repurchase"),
                    ("adjustment", "adjustment"),
                    ("goal_approved", "goal_approved"),
                    ("goal_failed", "goal_failed"),
                    ("focus_left", "focus_left"),
                ],
                max_length=24,
            ),
        ),
    ]
