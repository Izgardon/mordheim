"""A unit's take-downs (William, 29 Nov 2026: "Kills should be called Out of actions in a unit cards kill modal and
should be recorded as soon as you leave a battle"): how many he has taken out of action and each of them, newest
first, for his card. They count as soon as his player leaves the fight (battles/services/taken_out.py), of his own
campaign's battles only. A henchmen group's are its members' (dead and dismissed ones included), each naming the
model who scored it.
"""

from typing import TYPE_CHECKING, Any

from apps.battles.models import BattleKill
from apps.battles.services.taken_out import counted_kills
from apps.warbands.models import RosterUnit, Warband

if TYPE_CHECKING:
    from apps.warbands.units.kinds import UnitKindSpec


def _entry(kill: BattleKill, group: bool) -> dict[str, Any]:
    battle = kill.battle
    return {
        "id": kill.id,
        "victim": kill.victim_called(start=True),
        "victim_kind": kill.victim_kind,
        "victim_warband": kill.victim_warband.name if kill.victim_warband else None,
        "battle_id": kill.battle_id,
        "scenario": battle.scenario,
        "date": (battle.ended_at or battle.created_at).isoformat(),
        "round": kill.round,
        "phase": kill.phase,
        "how": kill.how,
        "by": kill.killer_called() if group else None,  # which model, for a group ("Kurt", "a Youngblood")
    }


def kill_history(kind: "UnitKindSpec", warband: Warband, unit: RosterUnit) -> dict[str, Any]:
    """`{taken_out, kills}`: how many he has taken out of action and each take-down, newest first (one read)."""
    kills = list(
        counted_kills()
        .filter(**{kind.killer: unit}, campaign_id=warband.campaign_id)
        .select_related("battle", "victim_warband")
        .order_by("-created_at", "-id")
    )
    group = kind.killer == "killer_group"
    return {"taken_out": len(kills), "kills": [_entry(kill, group) for kill in kills]}
