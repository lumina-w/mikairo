from django.db import migrations

from core.models import update_with_change_seq


def sum_logs(apps, schema_editor):
    """Whatever is measured sums its logs of the day (R3). These habits have at most one log a
    day, so no total and no closed result changes."""
    habits = apps.get_model("habits", "Habit").objects.filter(link_type="free", repeatable=False)
    # The devices pull the habits again.
    update_with_change_seq(habits.exclude(unit="yes_no"), repeatable=True)


class Migration(migrations.Migration):
    dependencies = [("habits", "0013_set_zero_limit_of_yes_no_quit_habits")]

    operations = [migrations.RunPython(sum_logs, migrations.RunPython.noop)]
