"""The campaign map (William, 30 Nov 2026): its switch, its picture (the uploaded bytes in a table of their own), its
districts held by a warband, and the roads between them."""

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("campaigns", "0030_house_rule_three_categories"),
        ("warbands", "0001_initial"),  # the warband table is all the holder needs
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.AddField(
            model_name="campaignsettings",
            name="enable_map",
            field=models.BooleanField(default=False),
        ),
        migrations.CreateModel(
            name="CampaignMap",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "background",
                    models.CharField(
                        choices=[
                            ("mordheim", "The city of Mordheim"),
                            ("plain", "Plain parchment"),
                            ("image", "Uploaded image"),
                        ],
                        default="mordheim",
                        max_length=10,
                    ),
                ),
                ("image_hash", models.CharField(blank=True, default="", max_length=64)),
                ("image_type", models.CharField(blank=True, default="", max_length=20)),
                (
                    "image_width",
                    models.PositiveSmallIntegerField(blank=True, null=True),
                ),
                (
                    "image_height",
                    models.PositiveSmallIntegerField(blank=True, null=True),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "campaign",
                    models.OneToOneField(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="map",
                        to="campaigns.campaign",
                    ),
                ),
            ],
            options={
                "db_table": "campaign_map",
            },
        ),
        migrations.CreateModel(
            name="CampaignMapDistrict",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("name", models.CharField(max_length=120)),
                ("x", models.FloatField(default=50)),
                ("y", models.FloatField(default=50)),
                ("rules", models.JSONField(blank=True, default=list)),
                ("colour", models.CharField(blank=True, default="", max_length=9)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("removed_at", models.DateTimeField(blank=True, null=True)),
                (
                    "campaign",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="map_districts",
                        to="campaigns.campaign",
                    ),
                ),
                (
                    "holder",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="map_districts",
                        to="warbands.warband",
                    ),
                ),
                (
                    "removed_by",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="+",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "db_table": "campaign_map_district",
                "ordering": ["name", "id"],
            },
        ),
        migrations.CreateModel(
            name="CampaignMapConnection",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "campaign",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="map_connections",
                        to="campaigns.campaign",
                    ),
                ),
                (
                    "first",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="+",
                        to="campaigns.campaignmapdistrict",
                    ),
                ),
                (
                    "second",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="+",
                        to="campaigns.campaignmapdistrict",
                    ),
                ),
            ],
            options={
                "db_table": "campaign_map_connection",
                "ordering": ["id"],
            },
        ),
        migrations.CreateModel(
            name="CampaignMapImage",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("data", models.BinaryField()),
                ("uploaded_at", models.DateTimeField(auto_now=True)),
                (
                    "map",
                    models.OneToOneField(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="image",
                        to="campaigns.campaignmap",
                    ),
                ),
                (
                    "uploaded_by",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="+",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "db_table": "campaign_map_image",
            },
        ),
        migrations.AddIndex(
            model_name="campaignmapdistrict",
            index=models.Index(fields=["campaign", "removed_at"], name="campaign_map_district_listed"),
        ),
        migrations.AddConstraint(
            model_name="campaignmapconnection",
            constraint=models.UniqueConstraint(fields=("first", "second"), name="unique_campaign_map_connection"),
        ),
        migrations.AddConstraint(
            model_name="campaignmapconnection",
            constraint=models.CheckConstraint(
                check=models.Q(("first__lt", models.F("second"))),
                name="campaign_map_connection_order",
            ),
        ),
    ]
