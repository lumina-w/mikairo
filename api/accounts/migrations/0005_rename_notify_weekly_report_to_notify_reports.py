from django.db import migrations


class Migration(migrations.Migration):
    """Flow 17 decision 7: one device alert setting for the three reports."""

    dependencies = [
        ("accounts", "0004_add_birth_date_and_onboarding_answers"),
    ]

    operations = [
        migrations.RenameField(
            model_name="user", old_name="notify_weekly_report", new_name="notify_reports"
        ),
    ]
