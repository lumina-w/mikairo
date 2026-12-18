from django.db import migrations

# ADR 0020 replaces the habit rules. Only test accounts exist, so every habit
# and everything derived from it is deleted instead of converted (owner
# decision of 18-12-2026).
DERIVED = (
    ("tracking", "HabitLog"),
    ("tracking", "PeriodResult"),
    ("tracking", "Milestone"),
    ("focus", "FocusSession"),
    ("gamification", "CoinTransaction"),
    ("gamification", "StreakFreeze"),
    ("notifications", "Notification"),
    ("reports", "WeeklyReport"),
    ("imports", "ImportJob"),
    ("habits", "Reminder"),
    ("habits", "HabitConfigVersion"),
    ("habits", "HabitPause"),
    ("habits", "Habit"),
)


def delete_habits(apps, schema_editor):
    for app_label, model_name in DERIVED:
        apps.get_model(app_label, model_name).objects.all().delete()
    apps.get_model("accounts", "User").objects.update(coin_balance=0)


class Migration(migrations.Migration):
    dependencies = [
        ("habits", "0003_add_subcategory_and_label_to_habit"),
        ("tracking", "0001_create_log_period_result_and_milestone"),
        ("focus", "0002_add_default_presets"),
        ("gamification", "0001_create_coins_and_freezes"),
        ("notifications", "0001_create_notification"),
        ("reports", "0002_backfill_best_streak_and_days"),
        ("imports", "0001_create_import_job"),
        ("accounts", "0004_add_birth_date_and_onboarding_answers"),
    ]

    operations = [migrations.RunPython(delete_habits, migrations.RunPython.noop)]
