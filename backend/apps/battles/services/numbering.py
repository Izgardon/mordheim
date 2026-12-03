"""The campaign battle number. William: "campaign battle number will just be greatest games played between the
players". A battle's number is the most games any of its warbands has played, this battle included.

A warband's game is a battle it played in (its player didn't decline, leave before the start or refuse a reported
result, and it wasn't taken off the record) that counts: a normal battle once it has started, unless it was
cancelled, and a reported result once every player approved it.

The number is set when the battle is made (what it would be then, for the invitation and the pre-battle) and set
again, for good, when it starts; a reported result's when its last player approves it. It never shifts afterwards,
whatever later battles do. Migration `0008_backfill_battle_number` numbered the battles played before this existed.
"""

from collections.abc import Iterable
from typing import Any

from django.db.models import Count, Q, QuerySet, Subquery
from django.db.models.functions import Coalesce, Greatest

from ..models import Battle, BattleParticipant

PLAYED = Q(battle__flow_type=Battle.FLOW_TYPE_NORMAL, battle__started_at__isnull=False) | Q(
    battle__flow_type=Battle.FLOW_TYPE_REPORTED_RESULT, battle__status=Battle.STATUS_ENDED
)


def counted(rows: QuerySet[BattleParticipant]) -> QuerySet[BattleParticipant]:
    """The places among these that count as a game played (each warband's game in a battle)."""
    return (
        rows.filter(PLAYED, removed_from_record=False)
        .exclude(status__in=BattleParticipant.LEFT_STATUSES)
        .exclude(battle__status=Battle.STATUS_CANCELED)
    )


def _games(rows: QuerySet[BattleParticipant]) -> QuerySet:
    """Each warband's games among these places: (warband_id, games) rows."""
    return counted(rows).order_by().values_list("warband_id").annotate(games=Count("battle_id", distinct=True))


def games_played(warband_ids: Iterable[int], *, excluding: int | None = None) -> dict[int, int]:
    """How many games each warband has played (one query); a warband with none is left out."""
    rows = BattleParticipant.objects.filter(warband_id__in=list(warband_ids))
    if excluding is not None:
        rows = rows.exclude(battle_id=excluding)
    return {warband_id: games for warband_id, games in _games(rows)}


def battle_turn(campaign: Any) -> Greatest:
    """The campaign's battle turn (William, 2 Dec 2026: "We only need to know battle number which is the warband with
    the most battles"): the most games any of its warbands has played, 1 before any. An expression to annotate a
    Campaign query with (`campaign` its id, or `OuterRef("pk")`), so it costs no query of its own."""
    rows = _games(BattleParticipant.objects.filter(battle__campaign_id=campaign))
    most = rows.order_by("-games").values("games")[:1]
    return Greatest(Coalesce(Subquery(most), 0), 1)


def battle_number(warband_ids: Iterable[int], *, battle_id: int | None = None) -> int:
    """The number of a battle these warbands play: the most games any of them has played besides it, plus this one."""
    return max(games_played(warband_ids, excluding=battle_id).values(), default=0) + 1
