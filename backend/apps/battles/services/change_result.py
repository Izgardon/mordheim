"""Changing an ended battle's result, from Settings > Battles (William, 29 Nov 2026: "Yes in settings page changing a
result would be helpful"): the campaign's owner and admins only, as before (William, 18 Nov 2026: "lets make it
changeable in the battle section of settings for owner and admin, nowhere else").

The new winners are the result entry's: any warbands still in the battle, none for "No winner"; everyone else lost.
What the old result fed follows it, under the battle lock and in the write's transaction:

- each warband's wins and losses: the old result's taken off, the new one's counted (never below 0);
- each warband's log keeps its `battle:complete` line and gains a `battle:result_changed` line in the server's words,
  saying who changed it and from what;
- the battle's pivotal moments are written again (`regenerate_pivotal_moments`; a claimed bounty's stays);
- a `battle_results_confirmed` event with the result it replaced (`changed_from`), for the battle's feed.

What reads the winners live follows by itself: the Battles page and its record windows, the chronicle's battle rows,
and the suggested XP and exploration dice of a player still in his aftermath (the view broadcasts them). What a
player's aftermath already applied (the leader's win XP, an exploration die for the win) stays as it is, and so does
gold: nothing applied is rewritten (William, 29 Nov 2026: "dont need experience already applied message"). The
battle's number counts games played, not wins, and bounties, encampments and plots read no winner.
"""

from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass, field

from django.db.models import F, Value
from django.db.models.functions import Coalesce, Greatest

from apps.users.names import display_name
from apps.warbands.models import Warband, WarbandLog

from ..models import Battle, BattleEvent, BattleParticipant
from ..validation.results import Results
from .events import append_event
from .finishing import check_sides
from .lifecycle import result_log

WON, LOST, NO_WINNER = "won", "lost", "no_winner"
WORDS = {WON: "won", LOST: "lost", NO_WINNER: "no winner"}


def outcome(warband_id: int, winner_ids: Iterable[int]) -> str:
    """A warband's result: won, lost, or no winner when nobody won (decision 8)."""
    winners = set(winner_ids)
    if not winners:
        return NO_WINNER
    return WON if warband_id in winners else LOST


def battle_label(battle: Battle) -> str:
    return f"Battle {battle.number}" if battle.number else (battle.scenario or f"battle #{battle.id}")


def result_changed_message(who: str, label: str, before: str, after: str) -> str:
    """ "Anna changed the result of Battle 3: won (was lost)." or, for a warband whose own result stands, "...: still
    lost." """
    if before == after:
        return f"{who} changed the result of {label}: still {WORDS[after]}."
    return f"{who} changed the result of {label}: {WORDS[after]} (was {WORDS[before]})."


def _correct_record(playing: list[BattleParticipant], old: list[int], new: list[int]) -> None:
    """Take the old result's win or loss off each warband and count the new one's: one UPDATE per change."""
    by_change: dict[tuple[int, int], list[int]] = defaultdict(list)
    for entry in playing:
        before, after = outcome(entry.warband_id, old), outcome(entry.warband_id, new)
        change = ((after == WON) - (before == WON), (after == LOST) - (before == LOST))
        if change != (0, 0):
            by_change[change].append(entry.warband_id)
    for (wins, losses), warband_ids in by_change.items():
        moved = {name: change for name, change in (("wins", wins), ("losses", losses)) if change}
        Warband.objects.filter(id__in=warband_ids).update(
            **{name: Greatest(Coalesce(F(name), Value(0)) + change, Value(0)) for name, change in moved.items()}
        )


def _log_change(battle: Battle, playing: list[BattleParticipant], old: list[int], actor) -> None:
    """One `battle:result_changed` line per warband still in the battle, beside its `battle:complete` line, which
    stays: in one INSERT."""
    who, label, new = display_name(actor), battle_label(battle), battle.winner_warband_ids_json
    WarbandLog.objects.bulk_create(
        WarbandLog(
            warband_id=entry.warband_id,
            feature="battle",
            entry_type="result_changed",
            payload={
                **result_log(set(new), entry, playing),
                "battle_id": battle.id,
                "was": outcome(entry.warband_id, old),
                "changed_by_user_id": actor.id,
                "message": result_changed_message(
                    who, label, outcome(entry.warband_id, old), outcome(entry.warband_id, new)
                ),
            },
        )
        for entry in playing
    )


@dataclass(frozen=True)
class ResultChange:
    """The change's event (none for a repeat) and the warbands whose record it changed."""

    events: list[dict] = field(default_factory=list)
    warband_ids: list[int] = field(default_factory=list)


def change_result(battle: Battle, results: Results, actor) -> ResultChange:
    """The ended (locked) battle's result becomes `results`, and everything it fed follows: nothing when the result
    is already this one (a repeat changes nothing)."""
    participants = list(BattleParticipant.objects.select_related("warband").filter(battle_id=battle.id).order_by("id"))
    playing = check_sides(participants, results)
    old = list(battle.winner_warband_ids_json or [])
    if set(old) == set(results.winners):
        return ResultChange()
    battle.winner_warband_ids_json = results.winners
    battle.save(update_fields=["winner_warband_ids_json", "updated_at"])
    _correct_record(playing, old, results.winners)
    _log_change(battle, playing, old, actor)
    losers = [entry.warband_id for entry in playing if entry.warband_id not in results.winners]
    payload = {
        "winner_warband_ids": results.winners,
        "loser_warband_ids": losers if results.winners else [],  # "No winner": nobody lost either
        "confirmed_by_user_id": actor.id,
        "changed_from": old,
    }
    event = append_event(battle, BattleEvent.TYPE_BATTLE_RESULTS_CONFIRMED, actor_user=actor, payload=payload)
    from apps.campaigns.pivotal_moments import regenerate_pivotal_moments

    regenerate_pivotal_moments(battle)
    return ResultChange([event], [entry.warband_id for entry in playing])


def result_choices(battle: Battle) -> dict:
    """What the Change result dialog offers: each warband still in the battle with its player and its result now."""
    rows = (
        BattleParticipant.objects.select_related("warband", "user")
        .filter(battle_id=battle.id)
        .exclude(status__in=BattleParticipant.LEFT_STATUSES)
        .order_by("id")
    )
    winners = battle.winner_warband_ids_json or []
    return {
        "battle": {"id": battle.id, "number": battle.number, "scenario": battle.scenario},
        "warbands": [
            {
                "id": row.warband_id,
                "name": row.warband.name,
                "player": display_name(row.user),
                "result": outcome(row.warband_id, winners),
            }
            for row in rows
        ],
    }
