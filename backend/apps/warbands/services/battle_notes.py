"""One battle on a warband's Battles tab (William, 29 Nov 2026: "a new Battles tab in warband page that just show your
battles, ... your own battle notes/unit notes from battles can live here"): the battle as its record lists it, the
battle notes its player wrote and the notes written on its units during the battle, in three queries.

The unit notes are `unit_information_json[key].notes`, each named as the battle's roster named him: a hero or hired
sword by his name, a henchmen group's note (kept on one member, as the battle screen keeps it) by the group's, a unit
added in the battle by his; else as its Aftermath named him. Whoever may edit the warband reads them (the view's
rule). The battle notes are his player's alone ("Only you see these", as a snapshot's `your_notes`): `battle_notes` is
null for anyone else, "" when he wrote none.
"""

from typing import Any

from apps.battles.models import Battle, BattleParticipant
from apps.battles.models.kill import called
from apps.campaigns.chronicle import unit_results
from apps.warbands.models import Warband

from .battle_record import battle_row, on_record, opponents_of


def _named(name: Any, unit_type: Any) -> str:
    return called(str(name or "").strip(), str(unit_type or "").strip(), start=True)


def _unit_names(row: BattleParticipant) -> dict[str, str]:
    """Each unit key's name in the battle, in the roster's order: heroes, henchmen, hired swords, then those added."""
    roster = row.roster_json if isinstance(row.roster_json, dict) else {}
    names: dict[str, str] = {}
    for unit in roster.get("heroes", []):
        names[unit.get("key")] = _named(unit.get("displayName"), unit.get("unitType"))
    for group in roster.get("henchmenGroups", []):
        for member in group.get("members", []):
            names[member.get("key")] = _named(group.get("name"), group.get("unitType"))
    for unit in roster.get("hirelings", []):
        names[unit.get("key")] = _named(unit.get("displayName"), unit.get("unitType"))
    for unit in row.custom_units_json if isinstance(row.custom_units_json, list) else []:
        if isinstance(unit, dict):
            names[str(unit.get("key", "")).strip()] = _named(unit.get("name"), unit.get("unit_type"))
    for key, result in unit_results(row.postbattle_json).items():
        names.setdefault(key, _named(result.get("group_name") or result.get("unit_name"), result.get("unit_type")))
    return names


def unit_notes(row: BattleParticipant) -> list[dict[str, str]]:
    """The notes written on the warband's units in the battle, a line each, in the roster's order."""
    information = row.unit_information_json if isinstance(row.unit_information_json, dict) else {}
    written = {
        key: entry["notes"].strip()
        for key, entry in information.items()
        if isinstance(entry, dict) and isinstance(entry.get("notes"), str) and entry["notes"].strip()
    }
    names = _unit_names(row)
    order = [key for key in names if key in written] + [key for key in written if key not in names]
    return [{"key": key, "name": names.get(key) or _named("", ""), "notes": written[key]} for key in order]


def warband_battle(warband: Warband, battle_id: int, user_id: int | None) -> dict[str, Any] | None:
    """The battle as the Battles tab opens it for this warband, None when it isn't one of its ended battles."""
    row = (
        on_record()
        .filter(warband_id=warband.id, battle_id=battle_id, battle__status=Battle.STATUS_ENDED)
        .select_related("battle")
        .only(
            "user_id",
            "battle_notes",
            "roster_json",
            "custom_units_json",
            "postbattle_json",
            "unit_information_json",
            *(
                f"battle__{field}"
                for field in ("number", "scenario", "ended_at", "created_at", "winner_warband_ids_json")
            ),
        )
        .first()
    )
    if row is None:
        return None
    opponents = list(opponents_of(warband).filter(battle_id=battle_id))
    return {
        **battle_row(row.battle, warband.id, opponents),
        "battle_notes": (row.battle_notes or "") if user_id is not None and row.user_id == user_id else None,
        "unit_notes": unit_notes(row),
    }
