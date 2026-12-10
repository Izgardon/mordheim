"""The campaign as members read it, and the bodies of create, PATCH and join."""

from typing import Any

from django.db.models import Q
from rest_framework import serializers

from apps.campaign_presets.models import CampaignPreset
from apps.exploration.models import ExplorationChart
from apps.warbands.services.ledger import MAX_TRADE_PRICE
from apps.warbands.utils.henchmen_level import normalize_henchmen_level_thresholds
from apps.warbands.utils.hero_level import normalize_hero_level_thresholds
from apps.warbands.utils.wyrdstone_prices import SHARD_ROWS, SIZE_BANDS

from ..models import GRADES, Campaign, CampaignType

SMALLINT_MAX = 32767  # the settings' PositiveSmallIntegerField columns (BUG-76)


def wyrdstone_prices_field(**kwargs: Any) -> Any:
    """The wyrdstone sell prices: a row of gold for each band for 1 to 7 shards and then 8 or more."""
    price = serializers.IntegerField(min_value=0, max_value=MAX_TRADE_PRICE)
    row = serializers.ListField(child=price, min_length=len(SIZE_BANDS), max_length=len(SIZE_BANDS))
    return serializers.ListField(child=row, min_length=SHARD_ROWS, max_length=SHARD_ROWS, **kwargs)


def preset_field() -> Any:
    """The published campaign being played (apps/campaign_presets), by id: one only, and null for none. What it
    dictates is applied at once; the settings it names are a guide, ticked on top of the campaign's own."""
    return serializers.PrimaryKeyRelatedField(queryset=CampaignPreset.objects.all(), required=False, allow_null=True)


def setting_ids_field() -> Any:
    """The settings in play, by id: an unknown id is a 400 (the always-on ones are added whatever is sent)."""
    return serializers.PrimaryKeyRelatedField(queryset=CampaignType.objects.all(), many=True, required=False)


class CampaignSerializer(serializers.ModelSerializer):
    player_count = serializers.IntegerField(read_only=True)
    role = serializers.CharField(read_only=True)
    max_players = serializers.IntegerField(source="settings.max_players", read_only=True)
    max_heroes = serializers.IntegerField(source="settings.max_heroes", read_only=True)
    max_hired_swords = serializers.IntegerField(source="settings.max_hired_swords", read_only=True)
    max_games = serializers.IntegerField(source="settings.max_games", read_only=True)
    starting_gold = serializers.IntegerField(source="settings.starting_gold", read_only=True)
    hero_death_roll = serializers.CharField(source="settings.hero_death_roll", read_only=True)
    hero_level_thresholds = serializers.ListField(
        source="settings.hero_level_thresholds",
        read_only=True,
        child=serializers.IntegerField(),
    )
    henchmen_level_thresholds = serializers.ListField(
        source="settings.henchmen_level_thresholds",
        read_only=True,
        child=serializers.IntegerField(),
    )
    hired_sword_level_thresholds = serializers.ListField(
        source="settings.hired_sword_level_thresholds",
        read_only=True,
        child=serializers.IntegerField(),
    )
    enable_encampments = serializers.BooleanField(source="settings.enable_encampments", read_only=True)
    enable_locations = serializers.BooleanField(source="settings.enable_locations", read_only=True)
    enable_map = serializers.BooleanField(source="settings.enable_map", read_only=True)
    default_resource_name = serializers.CharField(source="settings.default_resource_name", read_only=True)
    wyrdstone_prices = wyrdstone_prices_field(source="settings.wyrdstone_prices", read_only=True)
    enable_campaign_points = serializers.BooleanField(source="settings.enable_campaign_points", read_only=True)
    # Blood pacts (Mutiny in Marienburg's rule as a generic setting): the post-game's 2D6 per hired sword
    enable_blood_pacts = serializers.BooleanField(source="settings.enable_blood_pacts", read_only=True)
    underdog_experience = serializers.BooleanField(source="settings.underdog_experience", read_only=True)
    accolades = serializers.BooleanField(source="settings.accolades", read_only=True)  # apps/accolades
    # the exploration chart the post-game explores by (apps/exploration); null: the book's Mordheim chart
    exploration_chart_id = serializers.IntegerField(source="settings.exploration_chart_id", read_only=True)
    setting_ids = serializers.SerializerMethodField()  # the settings in play (grading phase 1)
    # the published campaign it plays, which dictates its rules (apps/campaign_presets); null: none picked
    preset_id = serializers.IntegerField(read_only=True, allow_null=True)

    def get_setting_ids(self, obj) -> list[int]:
        return sorted(link.campaign_type_id for link in obj.campaign_type_links.all())

    class Meta:
        model = Campaign
        fields = (
            "id",
            "name",
            "join_code",
            "max_players",
            "max_heroes",
            "max_hired_swords",
            "max_games",
            "starting_gold",
            "hero_death_roll",
            "hero_level_thresholds",
            "henchmen_level_thresholds",
            "hired_sword_level_thresholds",
            "enable_encampments",
            "enable_locations",
            "enable_map",
            "default_resource_name",
            "wyrdstone_prices",
            "enable_campaign_points",
            "enable_blood_pacts",
            "underdog_experience",
            "accolades",
            "exploration_chart_id",
            "setting_ids",
            "preset_id",
            "in_progress",
            "archived_at",
            # "workshop" for a player's workshop (apps/workshop), else "campaign"
            "kind",
            "player_count",
            "role",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "join_code",
            "kind",
            "archived_at",
            "player_count",
            "role",
            "created_at",
            "updated_at",
        )


class CampaignListSerializer(CampaignSerializer):
    """A campaign on the campaigns list: the campaign, and the reader's own warband in it (None without one), from
    `selectors.campaign_list_for_user`."""

    my_warband = serializers.SerializerMethodField()

    def get_my_warband(self, obj):
        warband_id = getattr(obj, "my_warband_id", None)
        if warband_id is None:
            return None
        return {"id": warband_id, "name": obj.my_warband_name, "type_name": obj.my_warband_type or ""}

    class Meta:
        model = Campaign
        fields: tuple[str, ...] = (*CampaignSerializer.Meta.fields, "my_warband")
        read_only_fields = CampaignSerializer.Meta.read_only_fields


class CampaignCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=120)
    # the settings in play: these, else the preset's (every setting at or below its grade; Up to 1c by default)
    setting_ids = setting_ids_field()
    preset = serializers.ChoiceField(choices=GRADES, required=False)  # the content grade, not the campaign preset
    preset_id = preset_field()  # the published campaign it plays, whose structural settings it starts on
    # left out, the preset's value stands (and 500 gc, 6 heroes and the pages off where it says nothing either)
    enable_encampments = serializers.BooleanField(required=False)
    enable_locations = serializers.BooleanField(required=False)
    enable_map = serializers.BooleanField(required=False)
    # the campaign type and the settings under More settings (William, 10 Dec 2026), as the form sends them
    enable_campaign_points = serializers.BooleanField(required=False)
    enable_blood_pacts = serializers.BooleanField(required=False)
    hero_death_roll = serializers.ChoiceField(choices=["d66", "d100"], required=False)
    default_resource_name = serializers.CharField(required=False, max_length=120, allow_blank=True)
    max_players = serializers.IntegerField(default=8)
    max_heroes = serializers.IntegerField(required=False, min_value=0, max_value=SMALLINT_MAX)
    max_hired_swords = serializers.IntegerField(default=3, min_value=0, max_value=SMALLINT_MAX)
    max_games = serializers.IntegerField(default=10, min_value=0, max_value=SMALLINT_MAX)
    starting_gold = serializers.IntegerField(default=500, min_value=0, max_value=MAX_TRADE_PRICE)

    def validate_max_players(self, value):
        if value < 2 or value > 16:
            raise serializers.ValidationError("Max players must be between 2 and 16")
        return value

    def validate(self, attrs):
        """A blank main resource is one left to the preset, else Wyrdstone."""
        name = attrs.pop("default_resource_name", None)
        if name is not None and name.strip():
            attrs["default_resource_name"] = name.strip()
        return attrs


class CampaignUpdateSerializer(serializers.Serializer):
    in_progress = serializers.BooleanField(required=False)
    name = serializers.CharField(required=False, max_length=120)  # a rename: trimmed, never blank
    max_heroes = serializers.IntegerField(required=False, min_value=0, max_value=SMALLINT_MAX)
    max_hired_swords = serializers.IntegerField(required=False, min_value=0, max_value=SMALLINT_MAX)
    starting_gold = serializers.IntegerField(required=False, min_value=0, max_value=MAX_TRADE_PRICE)
    hero_death_roll = serializers.ChoiceField(choices=["d66", "d100"], required=False)
    enable_encampments = serializers.BooleanField(required=False)
    enable_locations = serializers.BooleanField(required=False)
    enable_map = serializers.BooleanField(required=False)
    hero_level_thresholds = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        allow_empty=False,
    )
    henchmen_level_thresholds = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        allow_empty=False,
    )
    hired_sword_level_thresholds = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        allow_empty=False,
    )
    setting_ids = setting_ids_field()  # the settings in play, replacing them
    preset_id = preset_field()  # the published campaign it plays: changeable at any time, re-applying what it sets
    adjust_existing_warbands = serializers.BooleanField(required=False)  # with a new starting_gold (BUG-78)
    default_resource_name = serializers.CharField(required=False, max_length=120)  # renames every warband's
    wyrdstone_prices = wyrdstone_prices_field(required=False)  # the whole table (William, 8 Nov 2026)
    enable_campaign_points = serializers.BooleanField(required=False)  # William, 7 Nov 2026
    enable_blood_pacts = serializers.BooleanField(required=False)  # William, 16 Nov 2026
    underdog_experience = serializers.BooleanField(required=False)  # William, 2 Dec 2026
    accolades = serializers.BooleanField(required=False)  # William, 3 Dec 2026
    exploration_chart_id = serializers.IntegerField(required=False, allow_null=True)  # null: the book's chart

    def validate_exploration_chart_id(self, value):
        """A chart the campaign may use: the book's or one of its own (apps/exploration). Null is the book's."""
        if value is None:
            return None
        campaign_id = self.context.get("campaign_id")
        charts = ExplorationChart.objects.filter(pk=value, archived_at__isnull=True)
        if not charts.filter(Q(campaign__isnull=True) | Q(campaign_id=campaign_id)).exists():
            raise serializers.ValidationError("That exploration chart isn't in this campaign.")
        return value

    def validate_hero_level_thresholds(self, value):
        try:
            return normalize_hero_level_thresholds(value)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc

    def validate_henchmen_level_thresholds(self, value):
        try:
            return normalize_henchmen_level_thresholds(value)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc

    def validate_hired_sword_level_thresholds(self, value):
        try:
            return normalize_hero_level_thresholds(value)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc


class JoinCampaignSerializer(serializers.Serializer):
    join_code = serializers.CharField(max_length=6)

    def validate_join_code(self, value):
        cleaned = value.strip().upper()
        if len(cleaned) != 6:
            raise serializers.ValidationError("Join code must be 6 characters")
        return cleaned
