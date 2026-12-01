"""The warband log entries an aftermath step writes, in one INSERT and in this order: exploration, finds, kept stat
changes, missing games, items lost with dead units, what a Robbed unit lost, mounts lost and the unusual values that were allowed (the serious
injuries and advances were logged as their rolls locked in: lock_logs.py) (PERF-36: they were written one by one). Only the parts applied are logged, so each step
logs its own and no other (`explored` is None where the exploration wasn't applied). The battle's result is logged
when the battle ends (services/lifecycle.py)."""

from apps.warbands.models import WarbandLog

from ...models import Battle, BattleParticipant
from ..warnings import Warning
from .rewards import Exploration, Finds
from .units import UnitOutcome


def write_battle_logs(
    battle: Battle,
    participant: BattleParticipant,
    exploration: dict,
    explored: Exploration | None,
    finds: Finds,
    units: UnitOutcome,
    unusual: list[Warning],
) -> None:
    entries: list[tuple[str, str, dict]] = []
    if explored is not None:
        exploration_log = {
            "dice": exploration.get("dice_values", []),
            "amount": explored.amount,
            "amount_override": exploration.get("amount_override"),
            "resource": explored.resource_name,
            "rerolls": exploration.get("previous_rolls", []),  # kept by the server (services/exploration.py)
            # the places the multiples found, kept with the draft by the server too
            "places": [row.get("place") for row in exploration.get("places") or []],
        }
        entries.append(("battle", "exploration", exploration_log))
    if finds.gold_crowns > 0 or finds.items:
        entries.append(("battle", "finds", {"gold_crowns": finds.gold_crowns, "items": finds.items}))
    # each serious injury was logged as its roll locked in (lock_logs.py); kept stat changes, before and after
    entries += [("personnel", "stats_kept", stat_log) for stat_log in units.stat_logs]
    entries += units.missing_logs  # missing games: units back ("returns"), then injuries' new counts ("misses")
    if any(units.items_lost):
        entries.append(("battle", "items_lost", {"units": [entry for entry in units.items_lost if entry]}))
    entries += [("items", "robbed", entry) for entry in units.robbed]  # Robbed: what he lost, in the server's words
    if units.mounts_lost:  # mounts that died after the battle: rider, mount, the roll (bestiary rewrite step 5)
        entries.append(("battle", "mounts_lost", {"mounts": units.mounts_lost}))
    if unusual:  # allowed, answered and logged (decision 9)
        entries.append(("battle", "warnings", {"warnings": unusual}))
    WarbandLog.objects.bulk_create(
        WarbandLog(warband_id=participant.warband_id, feature=feature, entry_type=entry_type, payload=payload)
        for feature, entry_type, payload in entries
    )
