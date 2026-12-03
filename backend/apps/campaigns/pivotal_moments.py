"""Pivotal moments (next step 9): the headlines a normal battle's fight leaves, shown in the overview's and the
Battles page's battle rows (ordinary kills stay in the chronicle).

Battle only, never the post-game: built from the battle's live kills (battle_kill) and its out-of-action data (each
participant's selected units, and which were out of action when the fight ended), with the starting ratings. A kill
moment carries its kill's round and points at it (`source_kill`); result moments come last, with no round. A battle's
moments are written when it ends, in fight order (by round, then kill order; kills logged after the fight after
those), and `regenerate_pivotal_moments` writes them again (its management command, for dev data or after a rules
change: the same battle always gives the same moments).

The moments that are also battle accolades (William, 3 Dec 2026: "the pivotal moments take the accolades' rules
and names") are the accolades the fight earned (apps/accolades/battle.py: First Blood in the first turn, Rampage or
Massacre, Sharpshooter or Deadeye, Spellslinger or Battlemage, Whirlwind, Volley, Spellstorm, Shot and Steel, Giant
Slayer, Kingslayer, Spellbreaker, Champion, Last One Standing and Against All Odds), each a moment of its own kind
that its accolade rides on, enemies only. The rest stay moments only:

- Hero Slayer: a henchman takes out a hero;
- There can be only one: a leader takes out a leader (once per warband);
- Monster Hunter: a third-party creature slain (once per unit, at its first);
- Bloody Martyr: a unit with 2+ kills taken out of action, at the kill that took him out (a result moment when no
  recorded kill did);
- warband by warband, Untouched Triumph, Pyrrhic Victory and Wiped Out.
"""

from collections import Counter

from django.db import transaction
from django.db.models import QuerySet

from apps.accolades.battle import Award, battle_awards
from apps.accolades.rules import ACCOLADES, BATTLE
from apps.accolades.services.awarding import rebuild_battle_accolades
from apps.battles.models import Battle, BattleKill, BattleParticipant
from apps.battles.models.kill import CREATURE, HENCHMAN, HERO, KILLER_KINDS
from apps.battles.services.fighters import Fighter, Unit, fight_order, killer, unit_id
from apps.battles.services.kills import live_kills

from .models import PivotalMoment

HEADLINES = {
    "hero_slayer": "Hero Slayer",
    "there_can_be_only_one": "There can be only one",
    "monster_hunter": "Monster Hunter",
    "bloody_martyr": "Bloody Martyr",
    "untouched_triumph": "Untouched Triumph",
    "pyrrhic_victory": "Pyrrhic Victory",
    "wiped_out": "Wiped Out",
    **{accolade.code: accolade.name for accolade in ACCOLADES if accolade.group == BATTLE},
}
BOUNTY_CLAIMED = "bounty_claimed"  # a bounty paid for a kill in the battle (apps/bounties/services/payment.py)


class Moments:
    """The battle's moments as they are found, in order."""

    def __init__(self, battle: Battle, fighters: list[Fighter]) -> None:
        self.battle = battle
        self.warbands = {fighter.participant.warband_id for fighter in fighters}
        self.rows: list[PivotalMoment] = []

    def add(
        self, warband_id: int, kind: str, detail: str, *, unit: Unit | None = None, kill: BattleKill | None = None
    ) -> PivotalMoment | None:
        if warband_id not in self.warbands:  # a warband that left before the fight
            return None
        row = PivotalMoment(
            campaign_id=self.battle.campaign_id,
            battle_id=self.battle.id,
            warband_id=warband_id,
            source_kill=kill,
            round=kill.round if kill else None,
            kind=kind,
            headline=HEADLINES[kind],
            detail=detail,
            battle_ended_at=self.battle.ended_at or self.battle.created_at,
            **(unit.columns() if unit else {}),
        )
        self.rows.append(row)
        return row


def _taken_out_by(kills: list[BattleKill], martyrs: dict[str, int]) -> dict[int, list[str]]:
    """For each martyr (unit key: his warband) a recorded kill took out, that kill's id (the last that did)."""
    found: dict[str, int] = {}
    for kill in kills:
        key = kill.victim_unit_key
        if kill.victim_kind in KILLER_KINDS and key in martyrs and kill.victim_warband_id == martyrs[key]:
            found[key] = kill.id
    by_kill: dict[int, list[str]] = {}
    for key, kill_id in found.items():
        by_kill.setdefault(kill_id, []).append(key)
    return by_kill


def _kill_moments(moments: Moments, kills: list[BattleKill], martyrs: dict[str, tuple[Unit, int, int]]) -> set[str]:
    """Each kill's moments, in fight order; the martyrs placed at the kill that took them out (returned)."""
    creatures = Counter(unit_id(kill) for kill in kills if kill.victim_kind == CREATURE)
    taken_out = _taken_out_by(kills, {key: warband for key, (_unit, warband, _count) in martyrs.items()})
    leaders: set[int] = set()
    hunters: set[str] = set()
    for kill in kills:
        name, victim, unit, warband, who = (
            kill.killer_called(start=True),
            kill.victim_called(),
            killer(kill),
            kill.killer_warband_id,
            unit_id(kill),
        )

        def add(kind: str, detail: str) -> None:
            moments.add(warband, kind, detail, unit=unit, kill=kill)  # noqa: B023 (used at once)

        if kill.killer_kind == HENCHMAN and kill.victim_kind == HERO:
            add("hero_slayer", f"{name} took {victim} out of action.")
        if kill.killer_leader and kill.victim_leader and warband not in leaders:
            leaders.add(warband)
            add("there_can_be_only_one", f"{name} slew the enemy leader {victim}.")
        if kill.victim_kind == CREATURE and who not in hunters:
            hunters.add(who)
            count = creatures[who]
            more = f", the first of {count} creatures" if count > 1 else ""
            add("monster_hunter", f"{name} slew {victim}{more}.")
        for key in taken_out.get(kill.id, []):
            martyr, martyr_warband, count = martyrs[key]
            moments.add(martyr_warband, "bloody_martyr", _martyr(martyr, count), unit=martyr, kill=kill)
    return {key for keys in taken_out.values() for key in keys}


def _martyr(unit: Unit, count: int) -> str:
    return f"{unit.name} claimed {count} kills before being taken out of action."


def _outcome(fighter: Fighter, won: bool) -> tuple[str, str] | None:
    """Untouched Triumph or Pyrrhic Victory for a winner, Wiped Out for anyone else, from his out-of-action count."""
    selected, out, name = len(fighter.selected), len(fighter.out), fighter.name
    if selected == 0:
        return None
    if won and out == 0:
        return "untouched_triumph", f"{name} won without a single selected unit going out of action."
    if won and out > selected / 2:
        return "pyrrhic_victory", f"{name} won despite {out} of {selected} selected units going out of action."
    if not won and out * 4 >= selected * 3:
        return "wiped_out", f"{name} lost {out} of {selected} selected units."
    return None


def _result_moments(
    moments: Moments,
    battle: Battle,
    fighters: list[Fighter],
    martyrs: dict[str, tuple[Unit, int, int]],
) -> None:
    winners = set(battle.winner_warband_ids_json or [])
    for fighter in fighters:
        warband = fighter.participant.warband_id
        for martyr, martyr_warband, count in martyrs.values():
            if martyr_warband == warband:
                moments.add(warband, "bloody_martyr", _martyr(martyr, count), unit=martyr)
        if outcome := _outcome(fighter, warband in winners):
            moments.add(warband, *outcome)


def _martyrs(fighters: list[Fighter], kills: list[BattleKill]) -> dict[str, tuple[Unit, int, int]]:
    """Units with 2+ kills that ended out of action: unit key → (the unit, his warband, his kills)."""
    out = {(fighter.participant.warband_id, key) for fighter in fighters for key in fighter.out}
    counts = Counter((kill.killer_warband_id, kill.killer_unit_key) for kill in kills if kill.killer_unit_key)
    first: dict[tuple[int, str | None], BattleKill] = {}
    for kill in kills:
        first.setdefault((kill.killer_warband_id, kill.killer_unit_key), kill)
    return {
        key: (killer(first[(warband, key)]), warband, count)
        for (warband, key), count in counts.items()
        if key and count >= 2 and (warband, key) in out
    }


def build_moments(
    battle: Battle, fighters: list[Fighter], kills: list[BattleKill], awards: list[Award]
) -> tuple[list[PivotalMoment], dict[int, PivotalMoment]]:
    """The battle's moments (its fighters; its live kills in fight order; the accolades they earned), and each
    accolade's moment by its place among the awards."""
    moments = Moments(battle, fighters)
    ridden: dict[int, PivotalMoment] = {}
    for index, award in enumerate(awards):  # first, so an accolade leads its take-down's moments
        if row := moments.add(award.warband_id, award.code, award.detail, unit=award.unit, kill=award.kill):
            ridden[index] = row
    martyrs = _martyrs(fighters, kills)
    placed = _kill_moments(moments, kills, martyrs)
    unplaced = {key: martyr for key, martyr in martyrs.items() if key not in placed}
    _result_moments(moments, battle, fighters, unplaced)
    return moments.rows, ridden


def _read_fight(battle: Battle) -> tuple[list[BattleParticipant], list[BattleKill]]:
    """The battle's participants still in it (with their warbands) and its live kills."""
    participants = (
        BattleParticipant.objects.select_related("warband")
        .filter(battle_id=battle.id)
        .exclude(status__in=BattleParticipant.LEFT_STATUSES)
        .order_by("id")
    )
    return list(participants), list(live_kills(battle.id))


def _counts(battle: Battle) -> bool:
    return battle.flow_type == Battle.FLOW_TYPE_NORMAL and battle.status == Battle.STATUS_ENDED


def _fight_moments(battle: Battle) -> QuerySet[PivotalMoment]:
    """The moments the fight left: not a bounty claimed in it, which its payment writes and nothing here rebuilds."""
    return PivotalMoment.objects.filter(battle_id=battle.id).exclude(kind=BOUNTY_CLAIMED)


def _write(battle: Battle) -> int:
    """The battle's moments and its accolades (apps/accolades), written from what it holds now: how many moments."""
    participants, kills = _read_fight(battle) if _counts(battle) else ([], [])
    fighters = [Fighter.of(participant) for participant in participants]
    ordered = sorted(kills, key=fight_order)
    awards = battle_awards(battle, fighters, ordered)
    rows, ridden = build_moments(battle, fighters, ordered, awards)
    PivotalMoment.objects.bulk_create(rows)
    rebuild_battle_accolades(battle, awards, ridden)
    return len(rows)


def generate_pivotal_moments_for_battle(battle: Battle) -> None:
    """When the battle ends: its moments, once."""
    if not _counts(battle) or _fight_moments(battle).exists():
        return
    _write(battle)


def regenerate_pivotal_moments(battle: Battle) -> int:
    """The battle's moments written again from what it holds now (an ended normal battle; none otherwise): how
    many."""
    with transaction.atomic():
        _fight_moments(battle).delete()
        return _write(battle)
