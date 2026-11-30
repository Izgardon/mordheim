"""A preset may switch the campaign map on (William, 30 Nov 2026)."""

from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("campaign_presets", "0010_preset_encampments"),
    ]

    operations = [
        migrations.AddField(
            model_name="campaignpreset",
            name="enable_map",
            field=models.BooleanField(blank=True, null=True),
        ),
    ]
