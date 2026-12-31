from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("vision", "0006_image_title_and_description"),
    ]

    operations = [
        migrations.AddField(
            model_name="vision",
            name="title",
            field=models.CharField(blank=True, max_length=60, null=True),
        ),
    ]
