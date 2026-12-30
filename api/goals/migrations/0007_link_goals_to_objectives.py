import django.db.models.deletion
from django.db import migrations, models


def copy_objectives(apps, schema_editor):
    """A goal of the vision is for the objective of its checkpoint."""
    Goal = apps.get_model("goals", "Goal")
    Checkpoint = apps.get_model("vision", "Checkpoint")
    objective = Checkpoint.objects.filter(id=models.OuterRef("checkpoint_id"))
    Goal.objects.filter(checkpoint__isnull=False).update(
        objective=models.Subquery(objective.values("objective_id")[:1])
    )


class Migration(migrations.Migration):

    dependencies = [
        ("goals", "0006_add_savings_total_source"),
        ("vision", "0003_board_order_and_resources"),
    ]

    operations = [
        migrations.RemoveConstraint(model_name="goal", name="uniq_live_goal_per_period"),
        migrations.AddField(
            model_name="goal",
            name="objective",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="goals",
                to="vision.objective",
            ),
        ),
        migrations.RunPython(copy_objectives, migrations.RunPython.noop, elidable=True),
    ]
