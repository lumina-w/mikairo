from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("tracking", "0005_milestone_threshold_by_unit"),
    ]

    operations = [
        migrations.AddField(
            model_name="periodresult",
            name="coins",
            field=models.IntegerField(blank=True, null=True),
        ),
    ]
