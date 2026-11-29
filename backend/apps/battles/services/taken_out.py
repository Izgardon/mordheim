"""How many a unit has taken out of action (William, 29 Nov 2026: "Kills should be called Out of actions in a unit cards
kill modal and should be recorded as soon as you leave a battle, not after all teams have readied up").

One source of truth, the battle_kill table: a unit's count is its live take-downs (not voided) of the battles its
player has left the fight of (his participant `finished_battle` or `confirmed_postbattle`) or that have ended, never
a cancelled one's. Nothing is stored on the unit, so leaving the fight counts them at once, an Undo after it takes
one off, and no step of the aftermath adds them again. A henchmen group's are its members' (dead and dismissed ones
too), a member's his own. Read with the unit's row (`taken_out_count`), so a roster read adds no query.
"""

from django.db.models import Count, Exists, IntegerField, OuterRef, Q, QuerySet, Subquery
from django.db.models.functions import Coalesce

from ..models import Battle, BattleKill, BattleParticipant

LEFT_THE_FIGHT = (BattleParticipant.STATUS_FINISHED_BATTLE, BattleParticipant.STATUS_CONFIRMED_POSTBATTLE)


def counted_kills() -> QuerySet[BattleKill]:
    """The take-downs that count: live, of a battle that ended or whose killer's player has left the fight (never a
    cancelled one's)."""
    left = BattleParticipant.objects.filter(
        battle_id=OuterRef("battle_id"), warband_id=OuterRef("killer_warband_id"), status__in=LEFT_THE_FIGHT
    )
    live = BattleKill.objects.filter(voided_at__isnull=True).exclude(battle__status=Battle.STATUS_CANCELED)
    return live.filter(Q(battle__status=Battle.STATUS_ENDED) | Exists(left))


def taken_out_count(killer: str) -> Coalesce:
    """One column: the counted take-downs whose `killer` ("killer_hero", "killer_group", ...) is the outer row."""
    rows = counted_kills().filter(**{killer: OuterRef("pk")}).order_by().values(killer)
    return Coalesce(Subquery(rows.annotate(count=Count("id")).values("count"), output_field=IntegerField()), 0)
