from django.db import migrations, models
import django.db.models.deletion

RENAMED = {
    "minimum_met": "habit_minimum",
    "target_met": "habit_target",
    "streak_freeze_purchase": "freeze_purchase",
}


def rename_reasons(apps, schema_editor):
    # Flow 19 decision 2: balances are kept, only the reasons change.
    CoinTransaction = apps.get_model("gamification", "CoinTransaction")
    for old, new in RENAMED.items():
        CoinTransaction.objects.filter(reason=old).update(reason=new)


class Migration(migrations.Migration):
    dependencies = [
        ("gamification", "0003_add_goal_coin_reasons"),
        ("habits", "0009_add_horizon_bonus"),
    ]

    operations = [
        migrations.RunPython(rename_reasons, migrations.RunPython.noop),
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
                ],
                max_length=24,
            ),
        ),
        migrations.AddField(
            model_name="cointransaction",
            name="horizon",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="+",
                to="habits.habithorizon",
            ),
        ),
        migrations.AddField(
            model_name="streakfreeze",
            name="source",
            field=models.CharField(
                choices=[("purchase", "purchase"), ("bonus", "bonus")],
                default="purchase",
                max_length=8,
            ),
        ),
        migrations.RenameField(
            model_name="streakfreeze", old_name="used_for_period_start", new_name="used_on_date"
        ),
    ]
