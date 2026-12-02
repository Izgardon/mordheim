"""The warband's health check (William, 2 Dec 2026, feature idea 9): every warning the server gives about a warband and
its units, gathered in one list in its own words, for the card on the warband page of whoever may edit it.

Each line is `{code, message, target}`, the target what it links to: a unit's card (`{"unit": "hero-12"}`, with
`"edit": true` where the fix is in its Edit form), a roster section (`{"section": "heroes"}`) or a setting
(`{"setting": "max_units"}`). The lines are the warband's, then each unit's in roster order: over the hero or
hired-sword cap or the warband's size, too many mounts, a group over its size, a wizard in armour, two mounts on one
rider, level-ups still to roll, picks still to choose, a stat above his race's maximum, a unit or henchman with no
name, a henchman without a piece of his group's kit he hasn't been left without, and the hired swords' gold upkeep
above what the warband holds (a campaign's warband; a workshop's keeps no gold). William, 2 Dec 2026, of the level-ups
and the upkeep: "Add em". Warnings, never blocks; nothing here is stored. Read from the roster the sheet has already
loaded, plus one query for the warband's mounts.
"""

from collections.abc import Mapping
from typing import Any

from apps.hirelings.fees import gold_due
from apps.warbands.models import Warband
from apps.warbands.units.caster_armour import armed_wizard_warning
from apps.warbands.units.companions import unit_companion_warnings, warband_mount_warnings
from apps.warbands.units.kinds import HENCHMEN_GROUP, HERO, HIRELING, KINDS, UnitKindSpec
from apps.warbands.units.services.beasts import group_size_warnings, warband_size_warnings
from apps.warbands.units.services.companions import warband_mounts

Line = dict[str, Any]

STATS = {
    "movement": "Movement",
    "weapon_skill": "Weapon Skill",
    "ballistic_skill": "Ballistic Skill",
    "strength": "Strength",
    "toughness": "Toughness",
    "wounds": "Wounds",
    "initiative": "Initiative",
    "attacks": "Attacks",
    "leadership": "Leadership",
}
PICKS = (
    ("pending_skills", "skill", "skills"),
    ("pending_spells", "spell", "spells"),
    ("pending_specials", "special", "specials"),
)
PRAYERS = ("prayer", "prayers")
NOUN = {HERO.key: "hero", HENCHMEN_GROUP.key: "henchmen group", HIRELING.key: "hired sword"}


def _line(code: str, message: str, target: Mapping[str, Any]) -> Line:
    return {"code": code, "message": message, "target": dict(target)}


def _over(count: int, most: int | None, noun: str) -> str | None:
    if most is None or count <= most:
        return None
    return f"The warband has {count} {noun}; the most it may have is {most}."


def _warband_lines(warband: Warband, summary: Mapping[str, Any], mounts: int) -> list[Line]:
    lines = []
    heroes = _over(summary.get("hero_count") or 0, summary.get("max_heroes"), "heroes")
    if heroes:
        lines.append(_line("hero_cap", heroes, {"section": "heroes"}))
    hired = _over(summary.get("hireling_count") or 0, summary.get("max_hired_swords"), "hired swords")
    if hired:
        lines.append(_line("hired_sword_cap", hired, {"section": "hired_swords"}))
    for found in warband_size_warnings(warband, summary.get("unit_count") or 0):
        lines.append(_line(found["code"], found["message"], {"setting": "max_units"}))
    lines += [_line(found["code"], found["message"], {"section": "heroes"}) for found in warband_mount_warnings(mounts)]
    return lines


def _picks(kind: UnitKindSpec, unit: Any) -> str | None:
    """ "1 skill, 2 prayers": what an advance left him to choose (a Priest's spells are prayers)."""
    if not kind.pick_advances:
        return None
    words = []
    for field, one, many in PICKS:
        count = int(getattr(unit, field, 0) or 0)
        if field == "pending_spells" and getattr(unit, "caster", "") == "Priest":
            one, many = PRAYERS
        if count:
            words.append(f"{count} {one if count == 1 else many}")
    return ", ".join(words) or None


def _above_race(unit: Any) -> str | None:
    """ "Strength 5 (max 4), Initiative 7 (max 6)": his stats above his race's maximum."""
    race = getattr(unit, "race", None)
    if race is None:
        return None
    over = [
        f"{label} {value} (max {most})"
        for field, label in STATS.items()
        if (value := getattr(unit, field)) is not None and (most := getattr(race, field)) is not None and value > most
    ]
    return ", ".join(over) or None


def _members(group: Any, card: Mapping[str, Any]) -> list[Line]:
    """A group's living members without a name, or without a piece of its kit (a gap not left so)."""
    items = {row.id: row.item.name for row in group.henchmen_group_items.all() if row.item_id}
    lines = []
    for member in group.henchmen.all():
        if not member.name.strip():
            lines.append(_line("no_name", f"A henchman of {group.name} has no name.", {**card, "edit": True}))
        for gap in getattr(member, "gap_entries", None) or []:
            if not gap.get("left") and gap.get("row_id") in items:
                message = f"{member.name} of {group.name} has no {items[gap['row_id']]}."
                lines.append(_line("kit_gap", message, card))
    return lines


def _unit_lines(kind: UnitKindSpec, unit: Any) -> list[Line]:
    card = {"unit": f"{kind.key}-{unit.id}"}
    name = unit.name.strip()
    lines = [] if name else [_line("no_name", f"A {NOUN[kind.key]} has no name.", {**card, "edit": True})]
    shown = name or f"The {NOUN[kind.key]}"
    warned = group_size_warnings(shown, len(unit.henchmen.all()), unit.max_size) if kind.has_members else []
    rows = list(getattr(unit, kind.items.relation).all())
    warned += armed_wizard_warning(unit, [row.item for row in rows if row.item_id])
    warned += unit_companion_warnings(shown, rows, kind.has_members)
    lines += [_line(found["code"], found["message"], card) for found in warned]
    rolls = int(getattr(unit, "level_up", 0) or 0)
    if rolls:
        lines.append(_line("level_up_to_roll", f"{shown}: {rolls} level-up{'s' if rolls > 1 else ''} to roll.", card))
    picks = _picks(kind, unit)
    if picks:
        lines.append(_line("picks_to_choose", f"{shown}: {picks} to choose.", card))
    above = _above_race(unit)
    if above:
        verb = "are above their" if kind.has_members else "is above his"
        lines.append(_line("above_race_max", f"{shown} {verb} race's maximum: {above}.", {**card, "edit": True}))
    if kind.has_members:
        lines += _members(unit, card)
    return lines


def _upkeep(warband: Warband, hirelings: list[Any]) -> list[Line]:
    """The hired swords' gold upkeep after a battle, when it is more than the warband holds: a blood-pacted one and one
    missing games owe none, as the post battle charges it (`postbattle/rewards.py`)."""
    if warband.in_workshop:
        return []
    owed = [unit for unit in hirelings if not unit.blood_pacted and not unit.missing_games]
    due = sum(gold_due(unit.upkeep_fee or {}) for unit in owed)
    if due <= warband.gold:
        return []
    message = f"The hired swords' upkeep is {due} gc after a battle; the warband holds {warband.gold} gc."
    return [_line("upkeep_short", message, {"section": "hired_swords"})]


def warband_health(warband: Warband, summary: Mapping[str, Any], rosters: Mapping[str, list[Any]]) -> list[Line]:
    """The health check's lines for a warband whose roster the sheet loaded (`rosters`, by kind key) and its
    summary's counts: the warband's lines, then each unit's in roster order."""
    lines = _warband_lines(warband, summary, warband_mounts(warband.id))
    lines += _upkeep(warband, rosters[HIRELING.key])
    for key, kind in KINDS.items():
        for unit in rosters[key]:
            lines += _unit_lines(kind, unit)
    return lines
