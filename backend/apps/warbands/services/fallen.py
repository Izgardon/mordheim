"""The Hall of the Fallen (William, 2 Dec 2026, feature idea 6): a warband's dead, remembered.

Every dead hero, hired sword and dramatis persona (the kinds registry's `fallen`: dead and not dismissed; no
henchmen, William, 2 Dec 2026: "Memorials just need to be for heroes and hired swords or dram"), newest death first,
each as his card stood when he died (William, 13 Dec 2026: "the unit cards at their death, completely uneditable"):
his unit payload, as the roster's detail shape reads it, for a dead unit is off the roster and keeps his kit on his
record (battles/services/items_lost.py). Beside it the battles he fought (his key among the units his player brought
to the warband's ended battles) and how he died, in the server's words: "Slain by Grukk (Ogre) of The Green Tide at
Battle 7." from the Dead result's kill (`BattleKill.killed`), else "Died after Battle 7." from the battle whose post
battle rolled it (no scenario: William, 2 Dec 2026, "Don't need scenario"), else "Died on 30/11/26." for a death set
by hand. A fixed number of queries, however many have fallen.
"""

from datetime import UTC, datetime
from typing import Any

from django.db.models import Q, prefetch_related_objects

from apps.battles.models import Battle, BattleKill
from apps.campaigns.selectors import format_short_date
from apps.warbands.models import Warband
from apps.warbands.prefetches import item_detail_prefetches
from apps.warbands.serializers import UNIT_SERIALIZERS
from apps.warbands.services.battle_record import on_record
from apps.warbands.units.kinds import HERO, HIRELING, UnitKindSpec

EARLIEST = datetime.min.replace(tzinfo=UTC)


def _units(kind: UnitKindSpec, warband: Warband) -> list[Any]:
    """His row read for the card's detail payload (the roster's own read), and the battle he died in."""
    units = kind.fallen(kind.objects.filter(warband=warband)).select_related("race", "died_in")
    return list(kind.with_loadout(units, detail=False))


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
        return f"Slain by {_killer(kill)} during {_battle_label(kill.battle)}."
    if battle is not None:
        return f"Died after {_battle_label(battle)}."
    return f"Died on {format_short_date(died_at)}." if died_at else "Died."


def _battle(battle: Battle | None) -> dict[str, Any] | None:
    return None if battle is None else {"id": battle.id, "number": battle.number}


class _Deeds:
    """What the fallen did, read once for all of them: the kills that killed them and the units brought to the
    warband's ended battles."""

    def __init__(self, warband: Warband, keys: dict[str, list[int]]) -> None:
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


def _entry(key: str, unit: Any, card: dict[str, Any], deeds: _Deeds) -> dict[str, Any]:
    kill = deeds.slain.get(key)
    battle = kill.battle if kill is not None else unit.died_in
    return {
        "key": key,
        "kind": key.split(":", 1)[0],
        "died_at": unit.died_at.isoformat() if unit.died_at else None,
        "death": death_line(kill, unit.died_in, unit.died_at),
        "battle": _battle(battle),
        "battles_fought": deeds.brought.get(key, 0),
        "unit": card,
    }


def warband_fallen(warband: Warband) -> list[dict[str, Any]]:
    """The warband's dead, newest death first (a death with no time last), each as the Hall of the Fallen shows him."""
    units = [(kind, unit) for kind in (HERO, HIRELING) for unit in _units(kind, warband)]
    if not units:
        return []
    keys: dict[str, list[int]] = {"hero": [], "hireling": []}
    for kind, unit in units:
        keys[kind.key].append(unit.id)
    items = [link.item for kind, unit in units for link in getattr(unit, kind.items.relation).all()]
    prefetch_related_objects(items, *item_detail_prefetches())
    deeds = _Deeds(warband, keys)
    rows = []
    for kind, unit in units:
        card = UNIT_SERIALIZERS[kind.key].detail(unit).data
        rows.append((unit, _entry(f"{kind.key}:{unit.id}", unit, card, deeds)))
    rows.sort(key=lambda pair: (pair[0].died_at or EARLIEST, pair[1]["key"]), reverse=True)
    return [entry for _, entry in rows]
