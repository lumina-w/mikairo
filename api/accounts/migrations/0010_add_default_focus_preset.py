import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0009_add_profile_photo_and_email_change"),
        ("focus", "0002_add_default_presets"),
    ]

    operations = [
        migrations.AddField(
            model_name="user",
            name="default_focus_preset",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.SET_NULL,
                related_name="+",
                to="focus.focuspreset",
            ),
        ),
    ]
