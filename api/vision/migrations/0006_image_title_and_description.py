from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("vision", "0005_balance_and_carrying"),
    ]

    operations = [
        migrations.AddField(
            model_name="visionimage",
            name="title",
            field=models.CharField(blank=True, max_length=80, null=True),
        ),
        migrations.AddField(
            model_name="visionimage",
            name="description",
            field=models.CharField(blank=True, max_length=280, null=True),
        ),
    ]
