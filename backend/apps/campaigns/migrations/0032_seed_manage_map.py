"""Seed the `manage_map` permission code (William, 30 Nov 2026: who edits the campaign map and changes any district's
holder). A new code needs its own data migration (0003 is a frozen copy of the constants as they stood); an upsert, so
it is safe where the row exists. Reversing leaves the row (grants may point at it)."""

from django.db import migrations


def seed(apps, schema_editor):
    CampaignPermission = apps.get_model("campaigns", "CampaignPermission")
    CampaignPermission.objects.update_or_create(code="manage_map", defaults={"name": "Manage the map"})


class Migration(migrations.Migration):
    dependencies = [
        ("campaigns", "0031_campaign_map"),
    ]

    operations = [
        migrations.RunPython(seed, migrations.RunPython.noop),
    ]
