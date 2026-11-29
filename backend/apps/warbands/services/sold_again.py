"""Selling a resource a second time since the warband's last battle warns (William, 29 Nov 2026: "warning when selling
primary resource for a second time after a battle saying you have done this already", in "both places": camp and the
warband page between battles). It goes ahead: a guide, not a gatekeeper.

The server decides from the ledger: a "Sell" row of the same resource ("Wyrdstone", "Wyrdstone x 3") written since the
warband's last battle, which is the last time one of its players left a fight (`BattleParticipant.finished_at`: the
post-game, where camp sells, starts then), never counting a battle he declined, left before its start, or one
cancelled. A warband that has never fought counts every sale it made. One query.
"""

from datetime import UTC, datetime

from django.db.models import DateTimeField, Q, Subquery, Value
from django.db.models.functions import Coalesce

from apps.battles.models import Battle, BattleParticipant
from apps.warbands.models import LedgerAction, Warband, WarbandTrade

NEVER = datetime(1970, 1, 1, tzinfo=UTC)
SOLD_AGAIN = "sold_again"


def _last_battle(warband_id: int) -> Subquery:
    left_a_fight = (
        BattleParticipant.objects.filter(warband_id=warband_id, finished_at__isnull=False)
        .exclude(status__in=BattleParticipant.LEFT_STATUSES)
        .exclude(battle__status=Battle.STATUS_CANCELED)
        .order_by("-finished_at")
        .values("finished_at")[:1]
    )
    return Subquery(left_a_fight, output_field=DateTimeField())


def sold_again_warnings(warband: Warband, name: str) -> list[dict[str, str]]:
    """The warning for a sale of `name` when the warband already sold it since its last battle (read before the new
    sale's row is written)."""
    since = Coalesce(_last_battle(warband.id), Value(NEVER, output_field=DateTimeField()))
    earlier = (
        WarbandTrade.objects.filter(warband=warband, action=LedgerAction.SELL)
        .filter(Q(description=name) | Q(description__startswith=f"{name} x "))
        .alias(since=since)
        .filter(created_at__gte=since)
    )
    if not earlier.exists():
        return []
    return [{"code": SOLD_AGAIN, "message": f"You've already sold {name} since your last battle."}]
