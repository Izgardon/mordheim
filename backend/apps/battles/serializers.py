"""How battles, participants and events are answered: the snapshot every battle response carries.

A snapshot is `{"battle": ..., "participants": [...]}`; reads and writes add the events they return. The participant
shape depends on the page asking (`?view=`): `active` is the lightest, `full` has everything.

A player's battle notes are his alone ("Only you see these"), so no participant carries them: a snapshot read for
someone adds his own as `your_notes` (`snapshot(..., viewer_user_id=...)`; a finished battle's are on his warband's
Battles tab, apps/warbands/services/battle_notes.py). A snapshot built for nobody — every broadcast, which one message sends to the whole channel —
has no such key, so notes cannot ride it.
"""

from django.db.models import Prefetch, prefetch_related_objects

from apps.realtime.services import get_battle_channel_name
from apps.users.names import display_name

from .models import Battle, BattleEvent, BattleParticipant
from .services.kills import unit_information_with_kills, with_live_kills
from .services.neutral_groups import public_groups
from .services.timing import is_overdue

PARTICIPANT_VIEWS = ("full", "prebattle", "active", "postbattle")


def _iso(value):
    return value.isoformat() if value else None


def serialize_battle(battle: Battle) -> dict:
    return {
        "id": battle.id,
        "campaign_id": battle.campaign_id,
        "created_by_user_id": battle.created_by_user_id,
        "flow_type": battle.flow_type,
        "status": battle.status,
        "scenario": battle.scenario,
        "scenario_id": battle.scenario_ref_id,  # the campaign scenario it is played as (apps/scenarios), or null
        "winner_warband_ids_json": battle.winner_warband_ids_json or [],
        "created_at": battle.created_at.isoformat(),
        "updated_at": battle.updated_at.isoformat(),
        "started_at": _iso(battle.started_at),
        "ended_at": _iso(battle.ended_at),
        "post_processed_at": _iso(battle.post_processed_at),
        "channel": get_battle_channel_name(battle.id),
        "state_version": battle.state_version,
        "last_activity_at": battle.last_activity_at.isoformat(),
        "closes_at": _iso(battle.closes_at),
        "overdue": is_overdue(battle),
        "results_pending": battle.results_pending,
        "results_confirmer_user_id": battle.results_confirmer_id,
        "round": battle.round,
        "round_request": battle.round_request or None,
        "neutral_groups": public_groups(battle),
        "number": battle.number,  # the campaign battle number (services/numbering.py)
    }


def _timeline(participant: BattleParticipant) -> dict:
    return {
        "invited_by_user_id": participant.invited_by_user_id,
        "invited_at": _iso(participant.invited_at),
        "responded_at": _iso(participant.responded_at),
        "joined_at": _iso(participant.joined_at),
        "ready_at": _iso(participant.ready_at),
        "canceled_at": _iso(participant.canceled_at),
        "battle_joined_at": _iso(participant.battle_joined_at),
        "finished_at": _iso(participant.finished_at),
        "confirmed_at": _iso(participant.confirmed_at),
        "skipped_postbattle": participant.skipped_postbattle,
    }


def last_activity(participant: BattleParticipant):
    """When the player last did anything in the battle (BATL-NEW-08's idle time): his last write to his own row, or
    his last read of it (presence, written at most once a minute), whichever is later. Phase changes others make
    (start, a manager's End, Close postbattle) also count, as they move his row."""
    seen = [moment for moment in (participant.updated_at, participant.last_seen_at) if moment is not None]
    return max(seen) if seen else None


def _without_notes(information: dict) -> dict:
    """The unit information with each unit's note left out: a note is its player's alone ("Only you see this")."""
    return {
        key: {field: value for field, value in entry.items() if field != "notes"} if isinstance(entry, dict) else entry
        for key, entry in information.items()
    }


def serialize_participant(participant: BattleParticipant, participant_view: str = "full", notes: bool = False) -> dict:
    """A participant as the battle's pages read it; his units' notes only with `notes` (read for him alone)."""
    information = unit_information_with_kills(participant)  # each unit's live kill_count
    payload = {
        "id": participant.id,
        "battle_id": participant.battle_id,
        "status": participant.status,
        "last_seen_at": _iso(participant.last_seen_at),
        "last_activity_at": _iso(last_activity(participant)),
        "selected_unit_keys_json": participant.selected_unit_keys_json or [],
        "unit_information_json": information if notes else _without_notes(information),
        "custom_units_json": participant.custom_units_json or [],
        "declared_result": participant.declared_result or None,
        "user": {"id": participant.user_id, "label": display_name(participant.user)},
        "warband": {"id": participant.warband_id, "name": participant.warband.name},
    }
    if participant_view == "active":
        return payload
    if participant_view in {"full", "prebattle", "postbattle"}:
        payload.update(_timeline(participant))
    if participant_view in {"full", "prebattle"}:
        payload["declared_rating"] = participant.declared_rating
    if participant_view in {"full", "postbattle"}:
        payload["postbattle_json"] = participant.postbattle_json or {}
    return payload


def serialize_event(event: BattleEvent) -> dict:
    return {
        "id": event.id,
        "battle_id": event.battle_id,
        "type": event.type,
        "actor_user_id": event.actor_user_id,
        "payload_json": event.payload_json or {},
        "created_at": event.created_at.isoformat(),
        "voided_at": _iso(event.voided_at),
    }


def snapshot_participants():
    """Every participant as a snapshot shows them: with the user and warband it reads and his units' live kills
    (battle_kill), without the roster."""
    participants = BattleParticipant.objects.select_related("user", "warband").defer("roster_json")
    return with_live_kills(participants).order_by("id")


def participants_prefetch() -> Prefetch:
    """Prefetch everything serialize_participant reads, so snapshots cost no extra queries."""
    return Prefetch("participants", queryset=snapshot_participants())


def your_notes(participants, user_id: int) -> str:
    """The reader's own battle notes in this battle (no query: the participants are already read), "" when he
    wrote none or isn't playing."""
    mine = next((entry for entry in participants if entry.user_id == user_id), None)
    return (mine.battle_notes or "") if mine else ""


def snapshot(battle: Battle, participants, participant_view: str = "full", viewer_user_id: int | None = None) -> dict:
    """The battle and its participants. With `viewer_user_id`, his own notes as `your_notes` and his own units'
    notes on his own participant; without one (every broadcast) neither, so a snapshot built for nobody carries
    nobody's notes, and no reader ever gets another player's."""
    rows = list(participants)
    payload = {
        "battle": serialize_battle(battle),
        "participants": [
            serialize_participant(
                participant,
                participant_view,
                notes=viewer_user_id is not None and participant.user_id == viewer_user_id,
            )
            for participant in rows
        ],
    }
    if viewer_user_id is not None:
        payload["your_notes"] = your_notes(rows, viewer_user_id)
    return payload


def snapshot_from_battle(battle: Battle, participant_view: str = "full", viewer_user_id: int | None = None) -> dict:
    """Snapshot a battle loaded with participants_prefetch()."""
    return snapshot(battle, battle.participants.all(), participant_view, viewer_user_id)


def battle_snapshot(battle_id: int, participant_view: str = "full", viewer_user_id: int | None = None) -> dict:
    battle = Battle.objects.filter(id=battle_id).prefetch_related(participants_prefetch()).first()
    if battle is None:
        return {"battle": None, "participants": []}
    return snapshot_from_battle(battle, participant_view, viewer_user_id)


def battle_state_payload(
    battle: Battle, since_event_id: int, participant_view: str = "full", viewer_user_id: int | None = None
) -> dict:
    """State for an already-loaded battle: participants and new events, without re-reading the battle."""
    prefetch_related_objects([battle], participants_prefetch())
    payload = snapshot_from_battle(battle, participant_view, viewer_user_id)
    events = BattleEvent.objects.filter(battle_id=battle.id, id__gt=since_event_id).order_by("id")
    payload["events"] = [serialize_event(event) for event in events]
    return payload
