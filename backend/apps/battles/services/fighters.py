"""A battle's fight as the pivotal moments and the accolades read it: each participant's side (`Fighter`: his selected
units and which ended out of action), the unit a line is about (`Unit`, with his keys when he is one of a warband's
own), a kill's killer, and the fight's order."""

from dataclasses import dataclass
from typing import Any

from ..models import BattleKill, BattleParticipant
from ..models.kill import FIGHT, HENCHMAN, ROW_KINDS


@dataclass(frozen=True)
class Unit:
    """The unit a moment is about: its name and, for one of a warband's own, its keys."""

    name: str
    kind: str | None = None
    hero: int | None = None
    henchman: int | None = None
    group: int | None = None
    hireling: int | None = None

    def columns(self) -> dict[str, Any]:
        keys = {"hero_id": self.hero, "henchman_id": self.henchman, "group_id": self.group}
        return {"unit_kind": self.kind, **keys, "hireling_id": self.hireling, "unit_name": self.name[:120]}


def killer(kill: BattleKill) -> Unit:
    """The kill's killer: one of a warband's own with his keys, or a temporary unit by its name alone (so a moment
    names him and no accolade is his)."""
    if kill.killer_kind not in ROW_KINDS:
        return Unit(kill.killer_called(start=True))
    return Unit(
        kill.killer_called(start=True),
        kill.killer_kind,
        kill.killer_hero_id,
        kill.killer_henchman_id,
        kill.killer_group_id,
        kill.killer_hireling_id,
    )


def unit_id(kill: BattleKill) -> str:
    """Who scored the kill, to tally a unit's kills: his unit key, or the kill's own when his row is gone."""
    return kill.killer_unit_key or f"kill:{kill.id}"


def fight_order(kill: BattleKill) -> tuple[bool, bool, int, int]:
    """In the fight by round, then the order they were logged; kills logged after the fight last."""
    return (kill.phase != FIGHT, kill.round is None, kill.round or 0, kill.id)


@dataclass
class Fighter:
    """A participant's side of the fight: his selected units and which ended out of action."""

    participant: BattleParticipant
    selected: list[str]
    out: set[str]

    @classmethod
    def of(cls, participant: BattleParticipant) -> "Fighter":
        raw = participant.selected_unit_keys_json if isinstance(participant.selected_unit_keys_json, list) else []
        selected = list(dict.fromkeys(key.strip() for key in raw if isinstance(key, str) and key.strip()))
        info = participant.unit_information_json if isinstance(participant.unit_information_json, dict) else {}
        out = {key for key in selected if isinstance(info.get(key), dict) and info[key].get("out_of_action")}
        return cls(participant, selected, out)

    @property
    def name(self) -> str:
        return self.participant.warband.name

    def unit(self, unit_key: str) -> Unit:
        """One of his selected units by its key, named from his battle roster (or his temporary units)."""
        roster = self.participant.roster_json if isinstance(self.participant.roster_json, dict) else {}
        kind, _, raw_id = unit_key.partition(":")
        row_id = int(raw_id) if raw_id.isdigit() else None
        for group in roster.get("henchmenGroups", []):
            for member in group.get("members", []):
                if member.get("key") == unit_key:
                    return Unit(member.get("displayName") or "A henchman", HENCHMAN, henchman=row_id, group=group["id"])
        for entry in [*roster.get("heroes", []), *roster.get("hirelings", [])]:
            if entry.get("key") == unit_key and kind in ROW_KINDS:
                return Unit(entry.get("displayName") or kind.title(), kind, **{kind: row_id})
        for owner in [*roster.get("heroes", []), *roster.get("hirelings", []), *roster.get("henchmenGroups", [])]:
            for pet in owner.get("pets", []):
                if pet.get("key") == unit_key:
                    return Unit(pet.get("name") or "A pet")
        custom = self.participant.custom_units_json if isinstance(self.participant.custom_units_json, list) else []
        named = next((entry for entry in custom if isinstance(entry, dict) and entry.get("key") == unit_key), {})
        return Unit(str(named.get("name") or "A unit"))
