from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("plans", "0003_create_savings"),
    ]

    operations = [
        migrations.AddField(
            model_name="task",
            name="description",
            field=models.CharField(blank=True, max_length=280, null=True),
        ),
    ]
