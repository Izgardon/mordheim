from typing import Any

from rest_framework import serializers

from apps.items.materials import copy_name
from apps.warbands.heraldry import NO_BANNER, NO_COLOUR, NO_SIGIL, Banner, Sigil
from apps.warbands.models import Warband, WarbandResource, WarbandRule
from apps.warbands.models.warband import MAX_RULE_TEXT
from apps.warbands.services.ledger import MAX_TRADE_PRICE
from apps.warbands.services.prices import sale_price
from apps.warbands.services.rating_breakdown import rating_breakdown
from apps.warbands.services.resources import MAX_AMOUNT
from apps.warbands.services.roster_cost import roster_cost
from apps.warbands.services.summary import WarbandUnits, load_warband_units
from apps.warbands.units.companions import beast_kind
from apps.warbands.units.kinds import HERO, HIRELING
from apps.warbands.units.services.create import cap_limit
from apps.warbands.utils.wyrdstone_prices import size_band

from ..services.types import types_of
from .purchases import MaterialField
from .types import WarbandTypeBriefSerializer

HEX_COLOR_REGEX = r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$"


class WarbandSerializer(serializers.ModelSerializer):
    """A warband: what it is (`warband_type` and `counts_as`, with their settings and groups: one query,
    `services/types.py`), its record and settings, the plot it follows and its campaign point total (apps/plots:
    the plot comes whole with the sheet, and `services/plot_rules.py` wrote a rule per rung reached)."""

    warband_type = serializers.SerializerMethodField()
    counts_as = serializers.SerializerMethodField()
    plot_id = serializers.IntegerField(read_only=True, allow_null=True)

    def get_warband_type(self, obj: Warband) -> dict[str, Any] | None:
        own = types_of(obj)[0]
        return WarbandTypeBriefSerializer(own).data if own is not None else None

    def get_counts_as(self, obj: Warband) -> list[dict[str, Any]]:
        return list(WarbandTypeBriefSerializer(types_of(obj)[1], many=True).data)

    class Meta:
        model = Warband
        fields = (
            "id",
            "name",
            "warband_type",
            "counts_as",
            "campaign_id",
            "user_id",
            "wins",
            "losses",
            "backstory",
            "warband_link",
            "max_units",
            "template_variant",
            "plot_id",
            "campaign_points",
            "dice_color",
            "banner",
            "sigil",
            "sigil_color",
            "show_loadout_on_mobile",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "campaign_id",
            "user_id",
            "created_at",
            "updated_at",
        )


class WarbandUnitSummarySerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField(allow_null=True, required=False)
    unit_type = serializers.CharField(allow_null=True, required=False)


class WarbandSummarySerializer(serializers.ModelSerializer):
    resources = serializers.SerializerMethodField()
    rating = serializers.SerializerMethodField()
    mounts_rating = serializers.SerializerMethodField()  # the mounts' part of the rating (bestiary rewrite step 5)
    rating_breakdown = (
        serializers.SerializerMethodField()
    )  # each unit's part of it and its level (the header's windows)
    gold = serializers.SerializerMethodField()
    heroes = serializers.SerializerMethodField()
    hirelings = serializers.SerializerMethodField()
    henchmen_groups = serializers.SerializerMethodField()
    unit_count = serializers.SerializerMethodField()
    size_band = serializers.SerializerMethodField()  # the wyrdstone sell prices' column for unit_count
    hero_count = serializers.SerializerMethodField()
    max_heroes = serializers.SerializerMethodField()
    hireling_count = serializers.SerializerMethodField()
    max_hired_swords = serializers.SerializerMethodField()
    workshop = serializers.SerializerMethodField()  # a workshop's warband's running cost (apps/workshop)

    def _units(self, obj) -> WarbandUnits:
        # rating and the three unit lists share one load of the unit tables; the sheet passes the units it loaded
        provided: WarbandUnits | None = self.context.get("warband_units")
        if provided is not None:
            return provided
        cache: dict[int, WarbandUnits] = self.__dict__.setdefault("_units_cache", {})
        if obj.id not in cache:
            cache[obj.id] = load_warband_units([obj.id])[obj.id]
        return cache[obj.id]

    def get_gold(self, obj: Warband) -> int:
        return obj.gold  # the stored balance (services/ledger.py)

    def get_resources(self, obj):
        resources = getattr(obj, "resources", None)
        if resources is None:
            return []
        return WarbandResourceSerializer(resources.all(), many=True).data

    def get_mounts_rating(self, obj) -> int:
        return self._units(obj).mounts_rating

    def get_rating(self, obj):
        return self._units(obj).rating

    def get_rating_breakdown(self, obj) -> list[dict[str, Any]]:
        return rating_breakdown(self._units(obj), getattr(obj.campaign, "settings", None))

    def get_heroes(self, obj):
        return WarbandUnitSummarySerializer(self._units(obj).heroes, many=True).data

    def get_hirelings(self, obj):
        return WarbandUnitSummarySerializer(self._units(obj).hirelings, many=True).data

    def get_henchmen_groups(self, obj):
        groups = self._units(obj).henchmen_groups
        return WarbandUnitSummarySerializer(groups, many=True).data

    # Decision 12: warband size (max_units) only warns; the hero and hired-sword caps block adding units.
    def get_unit_count(self, obj) -> int:
        return self._units(obj).unit_count

    def get_size_band(self, obj) -> int:
        return size_band(self._units(obj).unit_count)

    def get_hero_count(self, obj) -> int:
        return self._units(obj).hero_count

    def get_max_heroes(self, obj) -> int | None:
        return cap_limit(HERO, obj)

    def get_hireling_count(self, obj) -> int:
        return self._units(obj).hireling_count

    def get_max_hired_swords(self, obj) -> int | None:
        return cap_limit(HIRELING, obj)

    def get_workshop(self, obj: Warband) -> dict[str, int] | None:
        """A workshop's warband's running cost (one query: roster_cost.py), so every write's summary carries the cost
        after it; it has no budget (William, 27 Nov 2026). Null for a campaign's warband (no query)."""
        if not obj.campaign.is_workshop:
            return None
        return {"cost": roster_cost(obj)}

    class Meta:
        model = Warband
        fields = (
            "resources",
            "rating",
            "mounts_rating",
            "rating_breakdown",
            "gold",
            "heroes",
            "hirelings",
            "henchmen_groups",
            "unit_count",
            "max_units",
            "size_band",
            "hero_count",
            "max_heroes",
            "hireling_count",
            "max_hired_swords",
            "workshop",
        )


class WarbandCreateSerializer(serializers.ModelSerializer):
    """Raising a warband: its name and type (one the campaign may pick, services/types.py), and what it counts as,
    its link (the picker fills it from the type) and the plot it follows (one the campaign plays with) if sent."""

    campaign_id = serializers.IntegerField(write_only=True)
    warband_type_id = serializers.IntegerField(min_value=1)
    counts_as_ids = serializers.ListField(child=serializers.IntegerField(min_value=1), required=False)
    plot_id = serializers.IntegerField(min_value=1, required=False, allow_null=True)

    class Meta:
        model = Warband
        fields = (
            "name",
            "warband_type_id",
            "counts_as_ids",
            "campaign_id",
            "max_units",
            "warband_link",
            "template_variant",
            "plot_id",
        )

    def validate_name(self, value):
        cleaned = str(value).strip()
        if not cleaned:
            raise serializers.ValidationError("Name is required")
        return cleaned


class WarbandUpdateSerializer(serializers.ModelSerializer):
    dice_color = serializers.RegexField(regex=HEX_COLOR_REGEX, required=False)
    # its heraldry (apps/warbands/heraldry.py): blank takes the banner down, or leaves the sigil bone
    banner = serializers.ChoiceField(
        Banner.choices, required=False, allow_blank=True, error_messages={"invalid_choice": NO_BANNER}
    )
    sigil = serializers.ChoiceField(
        Sigil.choices, required=False, allow_blank=True, error_messages={"invalid_choice": NO_SIGIL}
    )
    sigil_color = serializers.RegexField(
        regex=HEX_COLOR_REGEX, required=False, allow_blank=True, error_messages={"invalid": NO_COLOUR}
    )
    warband_type_id = serializers.IntegerField(min_value=1, required=False)  # never cleared: a warband has a type
    counts_as_ids = serializers.ListField(child=serializers.IntegerField(min_value=1), required=False)  # replaces
    # its plot (apps/plots): changed for nothing, as often as the player likes (William: "editable for free"); null
    # follows none. Its campaign point total is typed, and nothing but the player changes it
    plot_id = serializers.IntegerField(min_value=1, required=False, allow_null=True)

    class Meta:
        model = Warband
        fields = (
            "name",
            "warband_type_id",
            "counts_as_ids",
            "wins",
            "losses",
            "backstory",
            "max_units",
            "dice_color",
            "banner",
            "sigil",
            "sigil_color",
            "show_loadout_on_mobile",
            "warband_link",
            "template_variant",
            "plot_id",
            "campaign_points",
        )

    def validate_name(self, value):
        cleaned = str(value).strip()
        if not cleaned:
            raise serializers.ValidationError("Name is required")
        return cleaned


class WarbandResourceSerializer(serializers.ModelSerializer):
    """A resource; `is_default`: the campaign's default resource (first, never deleted, renamed by the campaign);
    `fixed`: one of the counters its preset gives every warband (never deleted or renamed)."""

    warband_id = serializers.IntegerField(read_only=True)

    class Meta:
        model = WarbandResource
        fields = ("id", "warband_id", "name", "amount", "is_default", "fixed")


class WarbandResourceCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = WarbandResource
        fields = ("name",)

    def validate_name(self, value):
        cleaned = str(value).strip()
        if not cleaned:
            raise serializers.ValidationError("Resource name is required")
        return cleaned


class WarbandResourceUpdateSerializer(serializers.Serializer):
    """PATCH resources/<id>/: `delta` adds to the stored amount (stopping at 0); `amount` sets it (0 or more, for
    clients from before pass 2); `name` renames it (next step 2). Other keys are ignored (BUG-68)."""

    amount = serializers.IntegerField(min_value=0, max_value=MAX_AMOUNT, required=False)
    delta = serializers.IntegerField(min_value=-MAX_AMOUNT, max_value=MAX_AMOUNT, required=False)
    name = serializers.CharField(max_length=120, required=False, trim_whitespace=True)

    def validate(self, attrs):
        if "amount" in attrs and "delta" in attrs:
            raise serializers.ValidationError("Send amount or delta, not both.")
        return attrs


class WarbandRuleSerializer(serializers.ModelSerializer):
    """A warband rule (models.WarbandRule): read, and written by POST rules/ and PATCH rules/<id>/ (a PATCH may send
    either field)."""

    title = serializers.CharField(max_length=160, trim_whitespace=True)
    description = serializers.CharField(
        max_length=MAX_RULE_TEXT, allow_blank=True, required=False, trim_whitespace=True
    )

    class Meta:
        model = WarbandRule
        fields = ("id", "title", "description")


class WarbandResourceSaleSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1, max_value=MAX_AMOUNT)
    price = serializers.IntegerField(min_value=0, max_value=MAX_TRADE_PRICE)


class StashCostSerializer(serializers.Serializer):
    cost = serializers.IntegerField(allow_null=True)
    quantity = serializers.IntegerField()


class WarbandItemSummarySerializer(serializers.Serializer):
    """A stash entry (services/stash.py StashEntry): the item, what the copies are made of (weapon materials; one
    entry per item and material, so a Gromril Sword is its own row), how many copies, the cost of the copies that
    leave first, and how many copies of each cost (BUG-117), the copies that leave first first."""

    id = serializers.IntegerField(source="item.id")
    name = serializers.CharField(source="item.name")
    material = serializers.CharField()  # "" for a plain copy
    shown_as = serializers.CharField()  # the name the copies were given; "" the item's own
    material_name = serializers.SerializerMethodField()  # "Gromril Hammer": what the row is called
    cost = serializers.IntegerField(allow_null=True)
    quantity = serializers.IntegerField()
    costs = StashCostSerializer(many=True)
    current_price = serializers.IntegerField(allow_null=True)  # what Buy again charges (decision 11)
    suggested_sale_price = serializers.SerializerMethodField()  # per copy, decision 3
    sale_price_basis = serializers.SerializerMethodField()
    beast_kind = serializers.SerializerMethodField()  # a beast's Animal item: a creature can be recruited from here

    def get_material_name(self, entry: Any) -> str:
        return copy_name(entry.material, entry.shown_as, entry.item.name)

    def get_beast_kind(self, entry: Any) -> str | None:
        return beast_kind(entry.item)

    def get_suggested_sale_price(self, entry: Any) -> int | None:
        return sale_price(entry.current_price, entry.cost).price

    def get_sale_price_basis(self, entry: Any) -> str | None:
        return sale_price(entry.current_price, entry.cost).basis


HIRELING_KIT = "A hired sword's or dramatis persona's kit changes only through his Edit form."


class WarbandItemTransferSerializer(serializers.Serializer):
    source_type = serializers.ChoiceField(choices=("hero", "hireling", "henchmen_group", "stash"))
    source_id = serializers.IntegerField(required=False, allow_null=True)
    cost = serializers.IntegerField(required=False, allow_null=True)  # from the stash: only copies of this cost
    material = MaterialField()  # only copies made of it (weapon materials); the copies keep it where they land
    target_type = serializers.ChoiceField(choices=("hero", "hireling", "henchmen_group", "stash"))
    target_id = serializers.IntegerField(required=False, allow_null=True)
    item_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1)

    def validate(self, attrs):
        source_type = attrs["source_type"]
        target_type = attrs["target_type"]
        source_id = attrs.get("source_id")
        target_id = attrs.get("target_id")

        if source_type == target_type and source_id == target_id:
            raise serializers.ValidationError("Source and target must differ.")
        if source_type == "stash":
            attrs["source_id"] = None
        elif source_id is None:
            raise serializers.ValidationError({"source_id": "source_id is required for non-stash sources."})
        if target_type == "hireling":
            # his kit changes only through his Edit form (William, 25 Nov 2026)
            raise serializers.ValidationError({"target_type": HIRELING_KIT})
        if target_type == "stash":
            attrs["target_id"] = None
        elif target_id is None:
            raise serializers.ValidationError({"target_id": "target_id is required for non-stash targets."})
        return attrs


class WarbandItemSaleSerializer(serializers.Serializer):
    source_type = serializers.ChoiceField(choices=("hero", "hireling", "henchmen_group", "stash"))
    source_id = serializers.IntegerField(required=False, allow_null=True)
    cost = serializers.IntegerField(required=False, allow_null=True)  # from the stash: only copies of this cost
    material = MaterialField()  # only copies made of it (weapon materials)
    item_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1)
    # the gold for all the copies; without it, the suggested sale price of each (decision 3)
    price = serializers.IntegerField(min_value=0, max_value=MAX_TRADE_PRICE, required=False, allow_null=True)

    def validate(self, attrs):
        source_type = attrs["source_type"]
        source_id = attrs.get("source_id")
        if source_type == "stash":
            attrs["source_id"] = None
        elif source_id is None:
            raise serializers.ValidationError({"source_id": "source_id is required for non-stash sources."})
        return attrs
