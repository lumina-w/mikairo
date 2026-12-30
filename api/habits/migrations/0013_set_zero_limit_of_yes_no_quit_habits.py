from django.db import migrations
from django.db.models import Q

from core.models import update_with_change_seq


def set_zero_limit(apps, schema_editor):
    """One relapse of a yes or no habit to quit is over its limit (R4): it was 1, which let one
    relapse count as met. Closed results stay as they were."""
    over = Q(minimum__gt=0) | Q(target__gt=0)
    habits = apps.get_model("habits", "Habit").objects.filter(kind="negative", unit="yes_no")
    apps.get_model("habits", "HabitConfigVersion").objects.filter(over, habit__in=habits).update(
        minimum=0, target=0
    )
    # The devices pull the habits again.
    update_with_change_seq(habits.filter(over), minimum=0, target=0)


class Migration(migrations.Migration):
    dependencies = [("habits", "0012_restrict_subcategory_of_habit")]

    operations = [migrations.RunPython(set_zero_limit, migrations.RunPython.noop)]
