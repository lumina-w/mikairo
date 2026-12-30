from django.db import migrations, models
from django.db.models import F


def fill_started_on(apps, schema_editor):
    """What already started counts from its first day, as its pace did until now."""
    apps.get_model("vision", "Objective").objects.filter(
        status__in=["active", "achieved"], started_on__isnull=True
    ).update(started_on=F("first_day"))


class Migration(migrations.Migration):

    dependencies = [
        ("vision", "0003_board_order_and_resources"),
    ]

    operations = [
        migrations.AddField(
            model_name="objective",
            name="started_on",
            field=models.DateField(blank=True, null=True),
        ),
        migrations.RunPython(fill_started_on, migrations.RunPython.noop, elidable=True),
    ]
