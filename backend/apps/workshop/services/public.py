"""The public pages of a workshop's shared warbands and lists (`GET public/warbands/<code>/`, `public/lists/<code>/`):
what anyone with the link reads, signed in or not, and what the link previews and search engines name.

Read only, and only what the pages show: a warband's name, type, heraldry, running cost, rating, units, rules and
each unit's profile, kit, skills, spells, rules and XP; a list as Reference → Warband lists shows it. Never its owner,
its campaign or workshop, its ledger or log, a unit's notes, or the ids its routes are written by. A deleted warband,
an archived list, a campaign's and a deleted account's read as not found (reads.py), in a fixed number of queries
whatever their size.
"""

from typing import Any

from rest_framework.exceptions import NotFound

from apps.core.share_codes import normalised
from apps.warband_templates.models import WarbandTemplate
from apps.warband_templates.selectors import template_details
from apps.warband_templates.serializers import WarbandTemplateDetailSerializer
from apps.warband_templates.services.item_names import template_item_names
from apps.warbands.models import Warband
from apps.warbands.services.sheet import load_roster, roster_bodies

from .reads import LIVE_WORKSHOP, live_warbands

NOT_SHARED = "Nothing is shared at this address any more."

STATS = (
    "movement",
    "weapon_skill",
    "ballistic_skill",
    "strength",
    "toughness",
    "wounds",
    "initiative",
    "attacks",
    "leadership",
    "armour_save",
    "written_stats",
    "effective_stats",
)
UNIT = ("name", "unit_type", "race_name", "xp", "advances", "large", *STATS)
KIND_FIELDS = {
    "heroes": (*UNIT, "fighter_key", "is_leader", "caster"),
    "henchmen_groups": (*UNIT, "fighter_key", "max_size", "no_level_ups", "is_animal", "beast_kind", "source_beast_id"),
    "hirelings": (*UNIT, "kind", "caster", "no_level_ups", "blood_pacted"),
}
ITEM = ("id", "name", "material_name", "type", "subtype", "strength", "range", "save", "single_use", "beast_kind")
ITEM_RULE = ("id", "rule_id", "shared", "name", "summary", "text", "table", "prebattle_roll", "prebattle_text")
SKILL = ("name", "description")
SPELL = ("name", "type", "dc", "dc_change", "description", "is_prayer")
SPECIAL = ("name", "type", "kind", "category", "description")
# a list's own fields the page has no use for, which only its campaign's routes are written by
LIST_PRIVATE = ("id", "campaign_id")


def _picked(row: dict[str, Any], keys: tuple[str, ...]) -> dict[str, Any]:
    return {key: row.get(key) for key in keys}


def public_unit(collection: str, body: dict[str, Any]) -> dict[str, Any]:
    """A unit's detail body cut down to what the page shows (`roster_bodies`' shape, so the page reads it as the
    sheet's): its profile, kit with each item's rules, skills, spells and rules, and a group's living models by name."""
    unit = _picked(body, KIND_FIELDS[collection])
    unit["items"] = [
        {**_picked(item, ITEM), "rules": [_picked(rule, ITEM_RULE) for rule in item.get("rules") or []]}
        for item in body.get("items") or []
    ]
    unit["skills"] = [_picked(skill, SKILL) for skill in body.get("skills") or []]
    unit["spells"] = [_picked(spell, SPELL) for spell in body.get("spells") or []]
    unit["specials"] = [_picked(special, SPECIAL) for special in body.get("specials") or []]
    if collection == "henchmen_groups":
        unit["henchmen"] = [{"name": member["name"]} for member in body["henchmen"] if not member.get("dead")]
    return unit


def public_warband(code: Any) -> dict[str, Any]:
    """A shared warband by its code, or a 404."""
    wanted = normalised(code)
    warband: Warband | None = live_warbands().filter(share_code=wanted).first() if wanted else None
    if warband is None:
        raise NotFound(NOT_SHARED)
    loaded = load_roster(warband)
    summary = loaded.summary
    bodies = roster_bodies(loaded.rosters)
    workshop = summary.get("workshop") or {}
    return {
        "kind": "warband",
        "share_code": warband.share_code,
        "name": warband.name,
        "warband_type": warband.warband_type.name if warband.warband_type else None,
        "banner": warband.banner,
        "sigil": warband.sigil,
        "sigil_color": warband.sigil_color,
        "dice_color": warband.dice_color,
        "cost": workshop.get("cost", 0),
        "rating": summary["rating"],
        "unit_count": summary["unit_count"],
        "max_units": summary["max_units"],
        "rules": [{"title": rule.title, "description": rule.description} for rule in warband.rules.all()],
        "item_names": template_item_names(warband),
        **{
            collection: [public_unit(collection, body) for body in rows]
            for collection, rows in bodies.items()
            if collection in KIND_FIELDS
        },
    }


def public_list(code: Any) -> dict[str, Any]:
    """A shared list by its code as Reference → Warband lists reads a template, or a 404."""
    wanted = normalised(code)
    rows = WarbandTemplate.objects.filter(archived_at__isnull=True, share_code=wanted, **LIVE_WORKSHOP)
    template = template_details(rows).first() if wanted else None
    if template is None:
        raise NotFound(NOT_SHARED)
    body = dict(WarbandTemplateDetailSerializer(template).data)
    for key in LIST_PRIVATE:
        body.pop(key, None)
    return {"kind": "list", "share_code": template.share_code, **body}
