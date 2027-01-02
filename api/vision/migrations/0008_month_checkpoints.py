from django.db import migrations, models


class Migration(migrations.Migration):
    """Checkpoints of a month (R33). Only the choices change: no SQL and no data."""

    dependencies = [("vision", "0007_vision_title")]

    operations = [
        migrations.AlterField(
            model_name="checkpoint",
            name="span",
            field=models.CharField(
                choices=[("half_year", "half_year"), ("quarter", "quarter"), ("month", "month")],
                max_length=9,
            ),
        ),
    ]
