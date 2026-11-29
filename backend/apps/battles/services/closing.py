"""Skipping postbattle, closing it, and skipping every open aftermath (decision 3, BUG-09, BATL-TWEAK-02).

A skipped player's results aren't applied, but the single-use items he used are used up (BUG-72). Close postbattle
ends a battle whose results are still pending, with the declared winners, which records the wins and losses; it is
the way out of a postbattle, since cancelling refuses one. Each player's aftermath is his own (William, 29 Nov 2026:
"a player shouldnt have to wait on another player to do their aftermath"), so closing skips nobody: only archiving
the campaign does (`skip_open_aftermaths`), as an archived campaign takes no writes.
"""

from django.utils import timezone

from ..models import Battle, BattleEvent, BattleParticipant
from ..validation.postbattle import empty_draft
from .events import append_event
from .lifecycle import end_battle
from .locks import locked
from .postbattle.steps import applied as applied_steps


def skip_postbattle(battle: Battle, participant: BattleParticipant, *, actor_user, closed_by=None) -> dict:
    """Mark the participant's postbattle skipped and return its event: nothing more applied (the items he used in
    battle were used up when his battle finished), and the draft cleared unless an aftermath step of his was already
    applied, whose record stands (William, 18 Nov 2026: what has reached the warband is never rolled back).
    `closed_by` is whoever closed it for him."""
    done = applied_steps(participant)
    if not done:
        participant.postbattle_json = empty_draft()
    participant.status = BattleParticipant.STATUS_CONFIRMED_POSTBATTLE
    participant.skipped_postbattle = True
    participant.confirmed_at = timezone.now()
    participant.save(update_fields=["postbattle_json", "status", "skipped_postbattle", "confirmed_at", "updated_at"])
    payload: dict = {"participant_user_id": participant.user_id, "skipped_postbattle": True}
    if closed_by is not None:
        payload["closed_by_user_id"] = closed_by.id
    return append_event(
        battle, BattleEvent.TYPE_PARTICIPANT_CONFIRMED_POSTBATTLE, actor_user=actor_user, payload=payload
    )


def close_postbattle(battle: Battle, *, actor_user, mode: str) -> list[dict]:
    """End the (locked) battle with the winners its players declared, wins and losses recorded; every aftermath
    stays its player's own. `actor_user` is None when the deadline closed it (mode "expired"). Returns the events."""
    events: list[dict] = []
    closed_by_user_id = actor_user.id if actor_user else None
    end_battle(battle, actor_user, events, closed_by_user_id=closed_by_user_id, mode=mode)
    return events


def skip_open_aftermaths(battle: Battle, *, actor_user) -> list[dict]:
    """Skip every player still in his aftermath (the battle is locked): an archived campaign's battles."""
    unfinished = locked(
        BattleParticipant.objects.filter(battle_id=battle.id, status=BattleParticipant.STATUS_FINISHED_BATTLE)
    )
    return [skip_postbattle(battle, entry, actor_user=actor_user, closed_by=actor_user) for entry in unfinished]


def skip(battle: Battle, participant: BattleParticipant, actor_user) -> list[dict]:
    """The participant skips his postbattle (`skip-postbattle/`)."""
    return [skip_postbattle(battle, participant, actor_user=actor_user)]
