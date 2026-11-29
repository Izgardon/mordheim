"""A unit's out of actions and kills, for his card's modal (William, 29 Nov 2026: "on the popup only list names of
people they have killed, have an initial simple line of 'this char has taken X units out of action' followed by their
kill list").

`taken_out` is how many he has taken out of action, as soon as his player leaves the fight (battles/services/
taken_out.py), of his own campaign's battles; `killed` names those of them his victims' owners rolled Dead
(`BattleKill.killed`, battles/services/postbattle/dead_kills.py), oldest first, and nothing else. A henchmen group's
are its members' (dead and dismissed ones included), each kill naming the member who scored it (`henchman_id`).
"""

from typing import TYPE_CHECKING, Any

from apps.battles.services.taken_out import counted_kills
from apps.warbands.models import RosterUnit, Warband

if TYPE_CHECKING:
    from apps.warbands.units.kinds import UnitKindSpec

COLUMNS = ("id", "killed", "victim_name", "victim_type", "killer_henchman_id")


def kill_history(kind: "UnitKindSpec", warband: Warband, unit: RosterUnit) -> dict[str, Any]:
    """`{taken_out, killed: [{id, name, henchman_id}]}` in one read."""
    taken = counted_kills().filter(**{kind.killer: unit}, campaign_id=warband.campaign_id).only(*COLUMNS)
    rows = list(taken.order_by("created_at", "id"))
    killed = [
        {"id": row.id, "name": row.victim_called(start=True), "henchman_id": row.killer_henchman_id}
        for row in rows
        if row.killed
    ]
    return {"taken_out": len(rows), "killed": killed}
