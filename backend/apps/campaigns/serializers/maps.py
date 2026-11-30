"""The campaign map (William, 30 Nov 2026): its picture, districts and roads, read whole, and written a part at a time.

What the reader may do with each district is the server's (`capabilities`, from `context["access"]`): take it, give
it up. Who holds one is written only by take and give up.
"""

from typing import Any

from rest_framework import serializers

from apps.users.names import display_name
from apps.warbands.models.warband import HEX_COLOR_REGEX

from ..access import CAMPAIGN_RULES
from ..models import (
    MAP_BACKGROUNDS,
    MAX_DISTRICT_RULE_TEXT,
    MAX_DISTRICT_RULE_TITLE,
    MAX_DISTRICT_RULES,
    CampaignMap,
    CampaignMapConnection,
    CampaignMapDistrict,
)

RULE_NEEDS_WORDS = "A rule line needs a title or a text."


def map_payload(found: CampaignMap) -> dict[str, Any]:
    """The picture behind the map, and the uploaded image's facts (null when none was uploaded)."""
    image = (
        {"hash": found.image_hash, "type": found.image_type, "width": found.image_width, "height": found.image_height}
        if found.image_hash
        else None
    )
    return {"background": found.background, "image": image}


def holder_of(district: CampaignMapDistrict) -> dict[str, Any] | None:
    """The warband holding it, with its player's name and its colour, from the row already read (no query)."""
    warband = district.holder
    if warband is None:
        return None
    return {"id": warband.pk, "name": warband.name, "player": display_name(warband.user), "colour": warband.dice_color}


class MapDistrictSerializer(serializers.ModelSerializer):
    """A district as the map reads it, with who holds it and what the reader may do with it."""

    holder = serializers.SerializerMethodField()
    capabilities = serializers.SerializerMethodField()

    class Meta:
        model = CampaignMapDistrict
        fields = ("id", "name", "x", "y", "rules", "colour", "holder", "capabilities")

    def get_holder(self, district: CampaignMapDistrict) -> dict[str, Any] | None:
        return holder_of(district)

    def get_capabilities(self, district: CampaignMapDistrict) -> dict[str, bool]:
        access = self.context["access"]
        if access.archived:
            return {"take": False, "give_up": False}
        takers = self.context.get("taker_ids", set())
        return {
            "take": bool(takers - {district.holder_id}),
            "give_up": district.holder_id is not None and CAMPAIGN_RULES["give_up_district"](access, district),
        }


class MapConnectionSerializer(serializers.ModelSerializer):
    """A road: its two districts, the lower id first."""

    a = serializers.IntegerField(source="first_id")
    b = serializers.IntegerField(source="second_id")

    class Meta:
        model = CampaignMapConnection
        fields = ("id", "a", "b")


class RuleLineSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=MAX_DISTRICT_RULE_TITLE, allow_blank=True, required=False, default="")
    text = serializers.CharField(max_length=MAX_DISTRICT_RULE_TEXT, allow_blank=True, required=False, default="")

    def validate(self, attrs: dict[str, str]) -> dict[str, str]:
        if not (attrs["title"] or attrs["text"]):
            raise serializers.ValidationError(RULE_NEEDS_WORDS)
        return attrs


class MapDistrictWriteSerializer(serializers.Serializer):
    """POST districts/ (a name and a place; the rest may follow) and PATCH districts/<id>/ (the fields sent: a move
    sends x and y)."""

    name = serializers.CharField(max_length=120, trim_whitespace=True)
    x = serializers.FloatField(min_value=0, max_value=100)
    y = serializers.FloatField(min_value=0, max_value=100)
    rules = RuleLineSerializer(many=True, required=False)
    colour = serializers.RegexField(HEX_COLOR_REGEX, allow_blank=True, required=False)

    def validate_rules(self, rows: list[dict[str, str]]) -> list[dict[str, str]]:
        if len(rows) > MAX_DISTRICT_RULES:
            raise serializers.ValidationError(f"At most {MAX_DISTRICT_RULES} rule lines.")
        return [{"title": row["title"], "text": row["text"]} for row in rows]


class MapWriteSerializer(serializers.Serializer):
    """PATCH map/: the picture behind it."""

    background = serializers.ChoiceField(choices=[key for key, _label in MAP_BACKGROUNDS])


class MapConnectSerializer(serializers.Serializer):
    """POST map/connections/: the two districts a road joins."""

    a = serializers.IntegerField()
    b = serializers.IntegerField()


class DistrictTakeSerializer(serializers.Serializer):
    """POST map/districts/<id>/take/: the warband taking it."""

    warband_id = serializers.IntegerField()
