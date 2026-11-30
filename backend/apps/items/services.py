import math
import re

from django.db import models

from apps.core.catalogue.cache import bump
from apps.core.models import CatalogueRemoval

from .models import Item, ItemAvailability, ItemAvailabilityWarband, ItemRuleLink

HALF_PRICE_ARMOUR_EFFECT_KEY = "half_price_armour"
IMPROVED_SHIELDS_EFFECT_KEY = "improved_shields"


SHIELD_SUBTYPE = "Shield"


def _prefetched_base_items(*, shields: bool):
    """The base catalogue's armour with what a clone copies (IMP-67), locked: a first edit of one waits, then finds
    the clone (or the sync waits, then finds the version). `shields`: its shields and bucklers alone, else every other
    piece of armour (body armour, helmets, cloaks, barding: the items rebuild's subtypes, where the rule once looked
    for an "Armour" subtype the catalogue no longer has and so changed nothing). An archived book item stays out."""
    armour = Item.objects.filter(campaign__isnull=True, type="Armour", archived_at__isnull=True)
    armour = armour.filter(subtype=SHIELD_SUBTYPE) if shields else armour.exclude(subtype=SHIELD_SUBTYPE)
    return (
        armour.prefetch_related(
            "rule_links",
            models.Prefetch(
                "availabilities",
                queryset=ItemAvailability.objects.prefetch_related("warband_links"),
            ),
        )
        .order_by("id")
        .select_for_update(of=("self",))
    )


def _clone_item_fields(source, clone, campaign_id, effect_key, *, save_value=None):
    clone.campaign_id = campaign_id
    clone.replaces = source
    clone.generated_effect_key = effect_key
    for field in CLONED_FIELDS:
        setattr(clone, field, getattr(source, field))
    clone.save_value = source.save_value if save_value is None else save_value


CLONED_FIELDS = (
    "campaign_type_id",  # a clone keeps its book item's setting, as a version does
    "name",
    "variant",
    "type",
    "subtype",
    "single_use",
    "flavour",
    "strength",
    "range",
    "statblock",
    "source",
    "link_url",
    "tags",
    "notes",
    "bestiary_entry_id",
)


def _sync_rule_links(source, clone):
    ItemRuleLink.objects.filter(item=clone).delete()
    ItemRuleLink.objects.bulk_create(
        [
            ItemRuleLink(
                item=clone,
                position=link.position,
                rule_id=link.rule_id,
                name=link.name,
                summary=link.summary,
                text=link.text,
                table=link.table,
                prebattle_roll=link.prebattle_roll,
                prebattle_text=link.prebattle_text,
            )
            for link in source.rule_links.all()
        ]
    )


def _half_price(availability):
    return None if availability.cost is None else int(math.ceil(availability.cost / 2))


def _same_price(availability):
    return availability.cost


ROW_FIELDS = ("label", "dice", "dice_multiplier", "cost_note", "rarity", "for_everyone", "note")


def _sync_availabilities(source, clone, cost_fn):
    """The clone's price rows become the source's, each at `cost_fn(availability)`, with who may buy each (IMP-67: one
    path for every effect; the rows in one INSERT, their who-can lines in another)."""
    ItemAvailability.objects.filter(item=clone).delete()
    source_availabilities = list(source.availabilities.all())
    cloned = ItemAvailability.objects.bulk_create(
        [
            ItemAvailability(
                item=clone,
                cost=cost_fn(availability),
                **{field: getattr(availability, field) for field in ROW_FIELDS},
            )
            for availability in source_availabilities
        ]
    )
    ItemAvailabilityWarband.objects.bulk_create(
        [
            ItemAvailabilityWarband(
                availability=cloned_availability,
                warband_type_id=line.warband_type_id,
                warband_group_id=line.warband_group_id,
                excluded=line.excluded,
            )
            for availability, cloned_availability in zip(source_availabilities, cloned, strict=True)
            for line in availability.warband_links.all()
        ]
    )


def _retire_clones(campaign_id, clones):
    """The campaign's copies, bestiary equipment and animals of these clones go back to their book items, then the
    clones go: a Revert's path (core/catalogue/versions.py; copies hold items with RESTRICT, BUG-16, BUG-51)."""
    from apps.core.catalogue import kinds, versions

    versions.retire(kinds.ITEMS, campaign_id, clones)


def _revert_generated_items_for_campaign(campaign_id, effect_key):
    clones = Item.objects.filter(campaign_id=campaign_id, generated_effect_key=effect_key, replaces__isnull=False)
    _retire_clones(campaign_id, list(clones.only("id", "replaces_id")))
    bump(campaign_id, "items")  # its cached items list shows the clones (PERF-13), and members refetch it (BUG-80)


def _sync_generated_items_for_campaign(campaign_id, *, effect_key, source_items, clone_sync_fn):
    """Clone each book item into the campaign through `clone_sync_fn` (a clone it has already is synced again), retire
    the effect's clones of items no longer in `source_items`, and move the campaign's copies onto the clones. A book
    item the campaign already has its own version of is left alone (the skipped versions are returned), and so is one
    it removed from its catalogue."""
    from apps.core.catalogue import kinds, remap

    removed = set(
        CatalogueRemoval.objects.filter(campaign_id=campaign_id, kind="items").values_list("entry_id", flat=True)
    )
    source_items = [item for item in source_items if item.id not in removed]  # hidden from the campaign
    versions = {
        version.replaces_id: version
        for version in Item.objects.filter(
            campaign_id=campaign_id, replaces_id__in=[item.id for item in source_items]
        ).select_related("replaces", "bestiary_entry")
    }
    skipped = [version for version in versions.values() if version.generated_effect_key != effect_key]
    clone_map = {}
    for source in source_items:
        clone = versions.get(source.id, Item())
        if clone.pk is not None and clone.generated_effect_key != effect_key:
            continue  # a hand-made version: the rule leaves it alone
        clone_sync_fn(source, clone)
        clone_map[source.id] = clone

    stale_clones = Item.objects.filter(campaign_id=campaign_id, generated_effect_key=effect_key).exclude(
        replaces_id__in=list(clone_map)
    )
    _retire_clones(campaign_id, list(stale_clones.only("id", "replaces_id")))
    remap.remap(kinds.ITEMS, campaign_id, {source_id: clone.id for source_id, clone in clone_map.items()})
    bump(campaign_id, "items")  # its cached items list shows the clones (PERF-13), and members refetch it (BUG-80)
    return skipped


def sync_half_price_armour_for_campaign(campaign_id):
    def clone_sync_fn(source, clone):
        _clone_item_fields(source, clone, campaign_id, HALF_PRICE_ARMOUR_EFFECT_KEY)
        clone.save()
        _sync_rule_links(source, clone)
        _sync_availabilities(source, clone, _half_price)

    return _sync_generated_items_for_campaign(
        campaign_id,
        effect_key=HALF_PRICE_ARMOUR_EFFECT_KEY,
        source_items=_prefetched_base_items(shields=False),
        clone_sync_fn=clone_sync_fn,
    )


def revert_half_price_armour_for_campaign(campaign_id):
    _revert_generated_items_for_campaign(campaign_id, HALF_PRICE_ARMOUR_EFFECT_KEY)


IMPROVED_SHIELDS_RULE = "Improved Shields"
IMPROVED_SHIELDS_TEXT = "House rule: this gives +1 to the armour save in close combat."
IN_COMBAT = "+1 in close combat"


def _format_improved_shield_save(save_value):
    """The save an improved shield prints: "6+" reads "6+ (5+ in close combat)", one with no save of its own (a
    buckler) "+1 in close combat", and any other wording keeps its words with the bonus after them, or alone where
    both won't fit the field (the Kite Shield's; its Improved Shields rule still says so)."""
    cleaned = str(save_value or "").strip()
    if not cleaned:
        return IN_COMBAT
    match = re.fullmatch(r"(\d+)\+", cleaned)
    if match:
        return f"{cleaned} ({max(1, int(match.group(1)) - 1)}+ in close combat)"
    worded = f"{cleaned}; {IN_COMBAT}"
    return worded if len(worded) <= Item._meta.get_field("save_value").max_length else cleaned


def _add_improved_shields_rule(source, clone):
    """The rule on every improved shield, after its book item's own (prefetched), so the store, his card and the
    battle say what it does."""
    position = max((link.position for link in source.rule_links.all()), default=-1) + 1
    ItemRuleLink.objects.create(item=clone, position=position, name=IMPROVED_SHIELDS_RULE, text=IMPROVED_SHIELDS_TEXT)


def sync_improved_shields_for_campaign(campaign_id):
    def clone_sync_fn(source, clone):
        _clone_item_fields(
            source,
            clone,
            campaign_id,
            IMPROVED_SHIELDS_EFFECT_KEY,
            save_value=_format_improved_shield_save(source.save_value),
        )
        clone.save()
        _sync_rule_links(source, clone)
        _add_improved_shields_rule(source, clone)
        _sync_availabilities(source, clone, _same_price)

    return _sync_generated_items_for_campaign(
        campaign_id,
        effect_key=IMPROVED_SHIELDS_EFFECT_KEY,
        source_items=_prefetched_base_items(shields=True),
        clone_sync_fn=clone_sync_fn,
    )


def revert_improved_shields_for_campaign(campaign_id):
    _revert_generated_items_for_campaign(campaign_id, IMPROVED_SHIELDS_EFFECT_KEY)
