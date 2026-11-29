"""What removing a member does to his open battles (decision 1, the brief's "What close means"), through pass 3's
battle services.

- Inviting, prebattle, a reported result waiting for approval, and an active battle nobody has applied a postbattle
  in: cancelled for everyone, as Settings > Active Battles cancels it (`cancel_battle`, mode "member_removed").
- Postbattle, an active battle someone has already applied his postbattle in (decision 4: it can't be cancelled
  any more), and an ended battle whose aftermath he hasn't finished (William, 29 Nov 2026: an aftermath outlasts its
  battle): only the removed player is skipped (his results aren't applied; single-use items he used are used up).
  Still fighting, he finishes first, undecided, which ends the fight if he was the last one in it. The battle ends
  as normal when its results are decided (`end_battle`).

Archiving the campaign (decision 5) closes every open battle the same way, for everyone at once
(`close_for_archive`): cancelled where removal would cancel it; otherwise the fight ends with the declared winners,
the battle ends (Close postbattle) and every aftermath still open is skipped, as an archived campaign takes no
writes.

Each battle is locked first and settled if it is past its deadline, as every battle write does. The caller raises
its state_version and broadcasts the events after commit.
"""

from collections.abc import Iterable

from django.db.models import Q

from apps.battles.models import Battle, BattleParticipant
from apps.battles.services.closing import close_postbattle, skip_open_aftermaths, skip_postbattle
from apps.battles.services.expiry import settle_during_write
from apps.battles.services.finishing import end_fight, finish_player
from apps.battles.services.lifecycle import cancel_battle
from apps.battles.services.locks import locked

OPEN_STATUSES = (
    Battle.STATUS_INVITING,
    Battle.STATUS_REPORTED_RESULT_PENDING,
    Battle.STATUS_PREBATTLE,
    Battle.STATUS_ACTIVE,
    Battle.STATUS_POSTBATTLE,
)
CANCELLED = "cancelled"
SKIPPED = "skipped"
REMOVAL_MODE = "member_removed"
ARCHIVE_MODE = "campaign_archived"
LEAVE_MODE = "member_left"  # the same clean-up when he leaves himself (decision 4)
DONE = (*BattleParticipant.LEFT_STATUSES, BattleParticipant.STATUS_CONFIRMED_POSTBATTLE)
# A BattleParticipant filter: a place removal changes, in an open battle or an aftermath its battle outlasted.
OPEN_PLACE = Q(battle__status__in=OPEN_STATUSES) & ~Q(status__in=DONE) | Q(
    battle__status=Battle.STATUS_ENDED, status=BattleParticipant.STATUS_FINISHED_BATTLE
)
# A Battle filter: what archiving closes.
TO_CLOSE = Q(status__in=OPEN_STATUSES) | Q(
    status=Battle.STATUS_ENDED, participants__status=BattleParticipant.STATUS_FINISHED_BATTLE
)


def open_participations(campaign_id: int, user_id: int):
    """The member's places in the campaign's open battles that removal changes (not left, not finished)."""
    return (
        BattleParticipant.objects.filter(OPEN_PLACE, user_id=user_id, battle__campaign_id=campaign_id)
        .select_related("battle")
        .order_by("battle_id")
    )


def outcome(battle: Battle, participants: Iterable[BattleParticipant]) -> str:
    """Whether removal cancels the battle or only skips the removed player in it."""
    applied = any(entry.status == BattleParticipant.STATUS_CONFIRMED_POSTBATTLE for entry in participants)
    if battle.status in (Battle.STATUS_POSTBATTLE, Battle.STATUS_ENDED) or (
        battle.status == Battle.STATUS_ACTIVE and applied
    ):
        return SKIPPED
    return CANCELLED


def close_for_removal(battle: Battle, user_id: int, actor, mode: str = REMOVAL_MODE) -> list[dict]:
    """Cancel the (locked) battle or skip the removed player in it; returns the events (none when there was
    nothing left to do, e.g. its deadline settled it first)."""
    settle_during_write(battle)
    if battle.status == Battle.STATUS_CANCELED:
        return []
    participants = list(locked(BattleParticipant.objects.filter(battle_id=battle.id).order_by("id")))
    mine = next((entry for entry in participants if entry.user_id == user_id), None)
    if mine is None or mine.status in DONE:
        return []
    if outcome(battle, participants) == CANCELLED:
        return [cancel_battle(battle, actor_user=actor, mode=mode)]
    events: list[dict] = []
    if mine.status == BattleParticipant.STATUS_IN_BATTLE:
        events += finish_player(battle, mine, BattleParticipant.DECLARED_UNDECIDED, actor).events
    events.append(skip_postbattle(battle, mine, actor_user=actor, closed_by=actor))
    return events


def close_for_archive(battle: Battle, actor) -> list[dict]:
    """Close the (locked) battle for everyone when its campaign is archived; returns the events (none when its
    deadline settled it first)."""
    settle_during_write(battle)
    if battle.status == Battle.STATUS_CANCELED:
        return []
    participants = list(locked(BattleParticipant.objects.filter(battle_id=battle.id).order_by("id")))
    if outcome(battle, participants) == CANCELLED:
        return [cancel_battle(battle, actor_user=actor, mode=ARCHIVE_MODE)]
    events: list[dict] = []
    if battle.status == Battle.STATUS_ACTIVE:  # someone applied his postbattle: the fight ends as declared
        playing = [entry for entry in participants if entry.status not in BattleParticipant.LEFT_STATUSES]
        winners = [entry.warband_id for entry in playing if entry.declared_result == BattleParticipant.DECLARED_WON]
        events += end_fight(battle, winners, actor, results_pending=False, mode=ARCHIVE_MODE)
    if battle.status == Battle.STATUS_POSTBATTLE:
        events += close_postbattle(battle, actor_user=actor, mode=ARCHIVE_MODE)
    return events + skip_open_aftermaths(battle, actor_user=actor)
