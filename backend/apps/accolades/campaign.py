"""The campaign accolades (rules.py's campaign group) each unit has earned by now, from his history
(services/history.py). Each is found where it was earned: the battle that made the count (his fifth for Seasoned, the
kill that made his fifth for Reaper) or, for what he is now (Battle-scarred, Gilded), the battle being checked.

Written once (services/campaign.py): a later check finds the same awards again and writes nothing. Veteran takes
Seasoned's place, so a unit with ten battles is never also given Seasoned.
"""

from collections import defaultdict
from dataclasses import dataclass

from apps.battles.models import BattleKill
from apps.battles.models.kill import KILLER_KINDS

from .battle import is_enemy
from .services.history import Fought, History, Holder

SEASONED, VETERAN = 5, 10
UNSCATHED_RUN = 5
REAPER_KILLS = 5
NEMESIS_BATTLES = 2
DEFIED_ROLLS = 3
SCARS = 3
WANTED_BATTLES = 3
GILDED_GC = 500


@dataclass(frozen=True)
class CampaignAward:
    code: str
    holder: Holder
    battle_id: int | None
    key: str = ""


def _battles(found: list[CampaignAward], holder: Holder, fought: list[Fought]) -> None:
    if len(fought) >= VETERAN:
        found.append(CampaignAward("veteran", holder, fought[VETERAN - 1].battle_id))
    elif len(fought) >= SEASONED:
        found.append(CampaignAward("seasoned", holder, fought[SEASONED - 1].battle_id))
    streak, runs = 0, 0
    for battle in fought:
        streak = 0 if battle.out else streak + 1
        if streak == UNSCATHED_RUN:  # each run of five in a row is one (a run of ten is two)
            runs, streak = runs + 1, 0
            found.append(CampaignAward("unscathed", holder, battle.battle_id, f"run:{runs}"))
    survived = [battle for battle in fought if battle.survived_roll]
    if len(survived) >= DEFIED_ROLLS:
        found.append(CampaignAward("defied_death", holder, survived[DEFIED_ROLLS - 1].battle_id))


def _wanted(found: list[CampaignAward], holder: Holder, fought: list[Fought]) -> None:
    """For each bounty on his head, the battles he fought while it stood and was not taken out of action in."""
    for bounty in holder.bounties:
        standing = [
            battle
            for battle in fought
            if not battle.out
            and battle.ended_at > bounty.created_at
            and (bounty.closed_at is None or battle.ended_at <= bounty.closed_at)
        ]
        if len(standing) >= WANTED_BATTLES:
            battle_id = standing[WANTED_BATTLES - 1].battle_id
            found.append(CampaignAward("wanted", holder, battle_id, f"bounty:{bounty.id}"))


def _row_victim(kill: BattleKill) -> str | None:
    """A victim who is one of a warband's own rows ("hero:9"): a battle's own units are named afresh each battle."""
    return kill.victim_unit_key if kill.victim_kind in KILLER_KINDS else None


def _kills(
    found: list[CampaignAward], history: History, holder: Holder, killed_by: dict[str, list[BattleKill]]
) -> None:
    mine = [kill for kill in history.kills if kill.killer_unit_key == holder.key and is_enemy(kill)]
    dead = [kill for kill in mine if kill.killed]
    if len(dead) >= REAPER_KILLS:
        found.append(CampaignAward("reaper", holder, dead[REAPER_KILLS - 1].battle_id))
    battles: dict[str, list[int]] = defaultdict(list)
    for kill in mine:
        victim = _row_victim(kill)
        if victim and kill.battle_id not in battles[victim]:
            battles[victim].append(kill.battle_id)
    for victim, seen in battles.items():
        if len(seen) >= NEMESIS_BATTLES:
            found.append(CampaignAward("nemesis", holder, seen[NEMESIS_BATTLES - 1], f"enemy:{victim}"))
    avenged: set[str] = set()
    for kill in dead:
        victim = _row_victim(kill)
        if not victim or victim in avenged:
            continue
        theirs = killed_by.get(victim, [])
        if any(
            earlier.victim_warband_id == holder.warband_id and earlier.created_at < kill.created_at
            for earlier in theirs
        ):
            avenged.add(victim)
            found.append(CampaignAward("avenger", holder, kill.battle_id, f"enemy:{victim}"))


def campaign_awards(history: History, battle_id: int | None) -> list[CampaignAward]:
    """Every campaign accolade each unit holds by now (`battle_id`: the battle being checked, where what he is now
    was earned), save Bounty Hunter, which a bounty's payment gives."""
    killed_by: dict[str, list[BattleKill]] = defaultdict(list)
    for kill in history.kills:
        if kill.killed and kill.killer_unit_key:
            killed_by[kill.killer_unit_key].append(kill)
    found: list[CampaignAward] = []
    for holder in history.holders:
        fought = history.fought.get(holder.key, [])
        _battles(found, holder, fought)
        _wanted(found, holder, fought)
        _kills(found, history, holder, killed_by)
        if holder.injuries >= SCARS:
            found.append(CampaignAward("battle_scarred", holder, battle_id))
        if holder.alive and holder.kit_worth >= GILDED_GC:
            found.append(CampaignAward("gilded", holder, battle_id))
    return found
