"""The Hall of the Fallen (William, 2 Dec 2026, feature idea 6): a warband's dead, remembered.

Every dead hero, hired sword and dramatis persona (the kinds registry's `fallen`: dead and not dismissed; no
henchmen, William, 2 Dec 2026: "Memorials just need to be for heroes and hired swords or dram"), newest death first,
each with what he did: the battles he fought (his key among the units his player brought to the warband's ended
battles), how many he took out of action and whom of them he killed (battle_kill, as his card's Kills reads it), his
advances, his injuries, his accolades (apps/accolades, read with his row) and how he died, in the server's words: "Slain by Grukk (Ogre) of The Green Tide at Battle 7."
from the Dead result's kill (`BattleKill.killed`), else "Died after Battle 7." from the battle whose post battle
rolled it (no scenario: William, 2 Dec 2026, "Don't need scenario"), else "Died on 30/11/26." for a death set by
hand. A fixed number of queries, however many have fallen.
"""

from datetime import UTC, datetime
from typing import Any

from django.contrib.postgres.expressions import ArraySubquery
from django.db.models import OuterRef, Q, QuerySet

from apps.accolades.reading import accolade_rows, accolades_payload
from apps.battles.models import Battle, BattleKill
from apps.battles.services.taken_out import counted_kills
from apps.campaigns.selectors import format_short_date
from apps.warbands.models import Warband
from apps.warbands.services.battle_record import on_record
from apps.warbands.units.kinds import HERO, HIRELING, UnitKindSpec
from apps.warbands.units.services.advance_lines import advance_lines

INJURY = "injury"  # a special's category (apps/special/categories.py)
EARLIEST = datetime.min.replace(tzinfo=UTC)


def _injuries(kind: UnitKindSpec) -> ArraySubquery:
    """A unit's injuries, read with his row: the names of his specials of the injury category, in the order gained."""
    links = kind.specials.model._default_manager.filter(**{kind.parent_field: OuterRef("pk")})
    return ArraySubquery(links.filter(special__category=INJURY).order_by("id").values("special__name"))


def _units(kind: UnitKindSpec, warband: Warband) -> QuerySet[Any]:
    units: QuerySet[Any] = kind.fallen(kind.objects.filter(warband=warband)).select_related("died_in")
    annotated: QuerySet[Any] = units.annotate(injuries=_injuries(kind), accolade_rows=accolade_rows(f"{kind.key}_id"))
    return annotated


def _battle_label(battle: Battle) -> str:
    """ "Battle 7", or "a battle" before it had a number."""
    return f"Battle {battle.number}" if battle.number else "a battle"


def _killer(kill: BattleKill) -> str:
    """ "Grukk (Ogre) of The Green Tide": the killer as the line names him, his type when he has a name of his own."""
    shown = kill.killer_called()
    if kill.killer_name and kill.killer_type and kill.killer_type != kill.killer_name:
        shown = f"{shown} ({kill.killer_type})"
    return f"{shown} of {kill.killer_warband.name}" if kill.killer_warband_id else shown


def death_line(kill: BattleKill | None, battle: Battle | None, died_at: datetime | None) -> str:
    """How he died, in the server's words, from the best we hold: the kill, the battle, the day, or nothing."""
    if kill is not None:
        return f"Slain by {_killer(kill)} at {_battle_label(kill.battle)}."
    if battle is not None:
        return f"Died after {_battle_label(battle)}."
    return f"Died on {format_short_date(died_at)}." if died_at else "Died."


def _battle(battle: Battle | None) -> dict[str, Any] | None:
    return None if battle is None else {"id": battle.id, "number": battle.number}


class _Deeds:
    """What the fallen did, read once for all of them: the kills they scored, the kills that killed them and the
    units brought to the warband's ended battles."""

    def __init__(self, warband: Warband, keys: dict[str, list[int]]) -> None:
        scored = Q(killer_hero_id__in=keys["hero"]) | Q(killer_hireling_id__in=keys["hireling"])
        rows = counted_kills().filter(scored, campaign_id=warband.campaign_id)
        self.scored: dict[str, list[BattleKill]] = {}
        for row in rows.order_by("created_at", "id"):
            self.scored.setdefault(str(row.killer_unit_key), []).append(row)
        died = Q(victim_hero_id__in=keys["hero"]) | Q(victim_hireling_id__in=keys["hireling"])
        deaths = BattleKill.objects.filter(died, killed=True, voided_at__isnull=True)
        self.slain = {
            str(row.victim_unit_key): row
            for row in deaths.select_related("battle", "killer_warband").order_by("created_at", "id")
        }  # the latest kill of each, should two say so
        fought = on_record().filter(warband_id=warband.id, battle__status=Battle.STATUS_ENDED)
        self.brought: dict[str, int] = {}
        for selected in fought.values_list("selected_unit_keys_json", flat=True):
            for key in set(selected if isinstance(selected, list) else []):
                self.brought[key] = self.brought.get(key, 0) + 1

    def of(self, key: str) -> dict[str, Any]:
        scored = self.scored.get(key, [])
        return {
            "battles_fought": self.brought.get(key, 0),
            "taken_out": len(scored),
            "killed": [row.victim_called(start=True) for row in scored if row.killed],
        }


def _entry(key: str, unit: Any, deeds: _Deeds, **shown: Any) -> dict[str, Any]:
    kill = deeds.slain.get(key)
    battle = kill.battle if kill is not None else unit.died_in
    return {
        "key": key,
        "kind": key.split(":", 1)[0],
        "id": unit.id,
        "name": unit.name,
        "died_at": unit.died_at.isoformat() if unit.died_at else None,
        "death": death_line(kill, unit.died_in, unit.died_at),
        "battle": _battle(battle),
        **deeds.of(key),
        **shown,
    }


def _shown(unit: Any) -> dict[str, Any]:
    priest = getattr(unit, "caster", "") == "Priest"
    return {
        "type": unit.unit_type,
        "xp": float(unit.xp),
        "advances": advance_lines(unit.level_up_history, priest=priest),
        "injuries": list(unit.injuries or []),
        "accolades": accolades_payload(unit.accolade_rows),
    }


def warband_fallen(warband: Warband) -> list[dict[str, Any]]:
    """The warband's dead, newest death first (a death with no time last), each as the Hall of the Fallen shows him."""
    units = [(kind, unit) for kind in (HERO, HIRELING) for unit in _units(kind, warband)]
    if not units:
        return []
    keys: dict[str, list[int]] = {"hero": [], "hireling": []}
    for kind, unit in units:
        keys[kind.key].append(unit.id)
    deeds = _Deeds(warband, keys)
    rows = [(unit, _entry(f"{kind.key}:{unit.id}", unit, deeds, **_shown(unit))) for kind, unit in units]
    rows.sort(key=lambda pair: (pair[0].died_at or EARLIEST, pair[1]["key"]), reverse=True)
    return [entry for _, entry in rows]
