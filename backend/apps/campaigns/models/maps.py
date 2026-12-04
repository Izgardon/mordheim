"""A campaign's map (William, 30 Nov 2026): the city's districts as places on a picture, the roads between them, and
the warband holding each.

A campaign has at most one map, made the first time the map is switched on, when the default layout (the city of
Mordheim, `catalogue_import/sources/campaign-maps/`) is copied in; from then on it is the campaign's to edit. A
**district** is a name, its place on the map (`x` and `y`, percentages of the picture's width and height, so a
picture of any size keeps them), its rules as titled lines the player reads ("Advantage", "Hard fought"), an optional
colour for its marker, and who holds it: a warband, or nobody. A **connection** is one road between two districts,
either way (stored with the lower id first). Districts are soft deleted; a connection is a link row and goes when it
is taken off (or stops being listed when either end is removed).

The picture behind it is the app's own art, plain parchment, or an image a manager uploaded. The image's bytes live
in their own table (`CampaignMapImage`), so reading the map never loads them; the map row keeps its hash (the image's
URL version and ETag), its type and its size.

Nothing is applied: holding a district changes no roll, gold or rating. Each change of holder writes a line in the
warbands' logs (services/district_holding.py).
"""

from django.conf import settings
from django.db import models

from .campaign import Campaign

MAX_DISTRICT_RULES = 12
MAX_DISTRICT_RULE_TITLE = 120
MAX_DISTRICT_RULE_TEXT = 4000
MAX_MAP_IMAGE_BYTES = 2 * 1024 * 1024  # the page sends at most about 1.5 MB (resized to WebP, 2048 px)
MAX_MAP_IMAGE_SIDE = 4096

MORDHEIM_ART = "mordheim"
PLAIN = "plain"
IMAGE = "image"
MAP_BACKGROUNDS = ((MORDHEIM_ART, "The city of Mordheim"), (PLAIN, "Plain parchment"), (IMAGE, "Uploaded image"))
MAP_IMAGE_TYPES = ("image/webp", "image/png", "image/jpeg")


class CampaignMap(models.Model):
    """The campaign's map: what it is drawn on. One per campaign, made when the map is first switched on."""

    campaign = models.OneToOneField(Campaign, related_name="map", on_delete=models.CASCADE)
    background = models.CharField(max_length=10, choices=MAP_BACKGROUNDS, default=MORDHEIM_ART)
    # the uploaded image's facts, read with the map; its bytes are CampaignMapImage's. Blank hash: none uploaded
    image_hash = models.CharField(max_length=64, blank=True, default="")
    image_type = models.CharField(max_length=20, blank=True, default="")
    image_width = models.PositiveSmallIntegerField(null=True, blank=True)
    image_height = models.PositiveSmallIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "campaign_map"

    def __str__(self) -> str:
        return f"Map of {self.campaign_id}"


class CampaignMapImage(models.Model):
    """The uploaded picture's bytes, read only by the endpoint that serves it."""

    map = models.OneToOneField(CampaignMap, related_name="image", on_delete=models.CASCADE)
    data = models.BinaryField()
    uploaded_at = models.DateTimeField(auto_now=True)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, related_name="+", on_delete=models.SET_NULL, null=True, blank=True
    )

    class Meta:
        db_table = "campaign_map_image"

    def __str__(self) -> str:
        return f"Image of map {self.map_id}"


class CampaignMapDistrict(models.Model):
    """One place on the map. `rules` is a list of `{"title", "text"}` lines; `holder` the warband holding it, null for
    nobody (and set null when the warband is deleted)."""

    campaign = models.ForeignKey(Campaign, related_name="map_districts", on_delete=models.CASCADE)
    name = models.CharField(max_length=120)
    x = models.FloatField(default=50)  # percent of the picture's width, from the left
    y = models.FloatField(default=50)  # percent of the picture's height, from the top
    rules = models.JSONField(default=list, blank=True)
    colour = models.CharField(max_length=9, blank=True, default="")  # its marker's colour; blank: the map's own
    holder = models.ForeignKey(
        "warbands.Warband", related_name="map_districts", on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    # soft delete by a manage_map holder: no longer listed, and its roads with it
    removed_at = models.DateTimeField(null=True, blank=True)
    removed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, related_name="+", on_delete=models.SET_NULL, null=True, blank=True
    )

    class Meta:
        db_table = "campaign_map_district"
        ordering = ["name", "id"]
        indexes = [models.Index(fields=["campaign", "removed_at"], name="campaign_map_district_listed")]

    def __str__(self) -> str:
        return f"{self.campaign_id}:{self.name}"


class CampaignMapConnection(models.Model):
    """A road between two districts, either way: `first` is the lower id."""

    campaign = models.ForeignKey(Campaign, related_name="map_connections", on_delete=models.CASCADE)
    first = models.ForeignKey(CampaignMapDistrict, related_name="+", on_delete=models.CASCADE)
    second = models.ForeignKey(CampaignMapDistrict, related_name="+", on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "campaign_map_connection"
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(fields=["first", "second"], name="unique_campaign_map_connection"),
            models.CheckConstraint(check=models.Q(first__lt=models.F("second")), name="campaign_map_connection_order"),
        ]

    def __str__(self) -> str:
        return f"{self.first_id}-{self.second_id}"
