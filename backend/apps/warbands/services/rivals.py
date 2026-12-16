"""A warband's rivals over its campaign (William, 16 Dec 2026: "a warbands most hated other warband based on the team that
has out of actioned the most of their troops over a campaign, as well as the most hated unit (unit that has killed
the most), as well as ... the warband you have killed the most units of"; named Arch-enemy, Butcher and Favourite
victims, ranked by out of actions with the deaths beside).

Out of actions are the counted take-downs (`battles/services/taken_out.counted_kills`: live, of a battle that ended or
that the killer's player has left the fight of, never a cancelled one's), the same count a unit card's Kills badge
reads; deaths are those whose victim then rolled Dead (`killed`). Only another warband counts: a creature, someone
typed in and the warband's own are left out. The Butcher is a unit row (a hero, hired sword or henchman), never a
temporary unit, which has none. A tie goes to the most deaths, then the name. Two queries however long the campaign.
"""

from typing import Any

from django.db.models import Count, F, Max, Q, QuerySet
from django.db.models.functions import Coalesce

from apps.battles.models import BattleKill
from apps.battles.models.kill import TEMPORARY
from apps.battles.services.taken_out import counted_kills
from apps.warbands.models import Warband

TALLY = {"taken_out": Count("id"), "dead": Count("id", filter=Q(killed=True))}


def _best(rows: list[dict[str, Any]], name: str) -> dict[str, Any] | None:
    """The row with the most out of actions, then the most deaths, then the first by name."""
    if not rows:
        return None
    return min(rows, key=lambda row: (-row["taken_out"], -row["dead"], (row[name] or "").casefold()))


def _warbands(kills: "QuerySet[BattleKill]", warband: Warband) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    """The warband that took out the most of this one's, and the one this warband took out the most of: one query."""
    theirs = Q(victim_warband=warband) & ~Q(killer_warband=warband)
    ours = Q(killer_warband=warband, victim_warband__isnull=False) & ~Q(victim_warband=warband)
    rows = list(
        kills.filter(theirs | ours)
        .order_by()
        .values("killer_warband_id", "killer_warband__name", "victim_warband_id", "victim_warband__name")
        .annotate(**TALLY)
    )
    against = [
        {"warband_id": row["killer_warband_id"], "name": row["killer_warband__name"], **_tally(row)}
        for row in rows
        if row["victim_warband_id"] == warband.id
    ]
    victims = [
        {"warband_id": row["victim_warband_id"], "name": row["victim_warband__name"], **_tally(row)}
        for row in rows
        if row["killer_warband_id"] == warband.id
    ]
    return _best(against, "name"), _best(victims, "name")


def _tally(row: dict[str, Any]) -> dict[str, int]:
    return {"taken_out": row["taken_out"], "dead": row["dead"]}


def _butcher(kills: "QuerySet[BattleKill]", warband: Warband) -> dict[str, Any] | None:
    """The enemy unit that took out the most of this warband's, by his name and type now (a henchman's his group's):
    one query."""
    rows = (
        kills.filter(victim_warband=warband)
        .exclude(killer_warband=warband)
        .exclude(killer_kind=TEMPORARY)
        .order_by()
        .values("killer_kind", "killer_hero_id", "killer_henchman_id", "killer_hireling_id", "killer_warband_id")
        .annotate(
            unit_name=Coalesce(
                Max("killer_hero__name"),
                Max("killer_henchman__name"),
                Max("killer_hireling__name"),
                Max("killer_name"),
            ),
            unit_type=Coalesce(
                Max("killer_hero__unit_type"),
                Max("killer_group__unit_type"),
                Max("killer_hireling__unit_type"),
                Max("killer_type"),
            ),
            warband_name=Max(F("killer_warband__name")),
            **TALLY,
        )
    )
    best = _best(list(rows), "unit_name")
    if best is None:
        return None
    return {
        "name": best["unit_name"],
        "type": best["unit_type"] or "",
        "warband_id": best["killer_warband_id"],
        "warband_name": best["warband_name"],
        **_tally(best),
    }


def warband_rivals(warband: Warband) -> dict[str, Any]:
    """`{arch_enemy, butcher, victims}`, each null until there is one."""
    kills = counted_kills().filter(campaign_id=warband.campaign_id)
    arch_enemy, victims = _warbands(kills, warband)
    return {"arch_enemy": arch_enemy, "butcher": _butcher(kills, warband), "victims": victims}
