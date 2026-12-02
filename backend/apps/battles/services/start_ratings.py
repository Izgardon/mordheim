"""Each warband's rating as its battle started, kept on its participant row (`start_rating`) by `start/`.

It is the rating the player went in with, as the pre-battle status showed it: the rating declared for him (the
warband's own when the battle was set up, which he may correct before readying) and his battle's own units'
(`custom_units_json`). A player with no declared rating is rated as his warband stands. The underdog bonus reads it
(postbattle/underdog.py), so a change to the warband or a declared rating later on moves nothing.
"""

from collections.abc import Iterable

from apps.warbands.services.summary import load_warband_units

from ..models import BattleParticipant


def _custom_units_rating(participant: BattleParticipant) -> int:
    units = participant.custom_units_json if isinstance(participant.custom_units_json, list) else []
    return sum(int(unit.get("rating") or 0) for unit in units if isinstance(unit, dict))


def start_ratings(participants: Iterable[BattleParticipant]) -> dict[int, int]:
    """Each participant's rating by participant id: no query when every one declared his, else three for the
    warbands of those who didn't (warbands/services/summary.py)."""
    entries = list(participants)
    undeclared = [entry.warband_id for entry in entries if entry.declared_rating is None]
    live = load_warband_units(undeclared) if undeclared else {}
    ratings = {}
    for entry in entries:
        base = entry.declared_rating if entry.declared_rating is not None else int(live[entry.warband_id].rating)
        ratings[entry.id] = max(0, base + _custom_units_rating(entry))
    return ratings
