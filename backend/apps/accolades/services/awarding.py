"""Writing accolades: when a battle may award any, a unit's columns, and a battle's accolades written afresh.

A battle awards accolades only in a campaign that has them on (`CampaignSettings.accolades`), when it is a battle
played in the app (a normal battle, never a reported result: William, 3 Dec 2026, "it shouldnt ever use pure recorded
battles for any increment") that ended once the campaign had them (`Campaign.accolades_from`: "just new").
"""

from typing import Any

from django.utils import timezone

from apps.battles.models import Battle
from apps.battles.services.fighters import Unit
from apps.campaigns.models import Campaign, PivotalMoment

from ..battle import Award
from ..models import HENCHMAN, HERO, HIRELING, UnitAccolade
from ..rules import BATTLE_CODES


def campaign_awarding(battle: Battle) -> Campaign | None:
    """The battle's campaign when it awards accolades at all (they are on, and it is no workshop): read with the
    battle when its view read `campaign__settings`, else once and kept on it."""
    campaign = battle.campaign
    settings = getattr(campaign, "settings", None)
    if campaign.is_workshop or settings is None or not settings.accolades:
        return None
    return campaign


def counts(campaign: Campaign, battle: Battle) -> bool:
    """The battle may award: played in the app, ended, and not before the campaign had accolades."""
    ended = battle.ended_at
    return (
        battle.flow_type == Battle.FLOW_TYPE_NORMAL
        and battle.status == Battle.STATUS_ENDED
        and ended is not None
        and ended >= campaign.accolades_from
    )


def unit_columns(unit: Unit) -> dict[str, Any] | None:
    """A unit's accolade columns, or None for one that isn't a warband's own row (a pet, a battle's own unit)."""
    if unit.kind == HERO and unit.hero:
        return {"unit_kind": HERO, "unit_key": f"hero:{unit.hero}", "hero_id": unit.hero}
    if unit.kind == HENCHMAN and unit.henchman:
        keys = {"henchman_id": unit.henchman, "group_id": unit.group}
        return {"unit_kind": HENCHMAN, "unit_key": f"henchman:{unit.henchman}", **keys}
    if unit.kind == HIRELING and unit.hireling:
        return {"unit_kind": HIRELING, "unit_key": f"hireling:{unit.hireling}", "hireling_id": unit.hireling}
    return None


def rebuild_battle_accolades(
    battle: Battle, awards: list[Award], moments: dict[int, PivotalMoment] | None = None
) -> int:
    """The battle's accolades written again from its awards (`moments`: each award's moment, by its place in the
    list), none when it may award none: how many. The caller holds the transaction."""
    UnitAccolade.objects.filter(battle_id=battle.id, code__in=BATTLE_CODES).delete()
    campaign = campaign_awarding(battle) if awards else None
    if campaign is None or not counts(campaign, battle):
        return 0
    rows = []
    for index, award in enumerate(awards):
        columns, moment = unit_columns(award.unit), (moments or {}).get(index)
        if columns is None:
            continue
        rows.append(
            UnitAccolade(
                campaign_id=battle.campaign_id,
                warband_id=award.warband_id,
                unit_name=award.unit.name[:120],
                code=award.code,
                key=f"battle:{battle.id}",
                battle_id=battle.id,
                moment=moment,
                earned_at=battle.ended_at or timezone.now(),
                **columns,
            )
        )
    UnitAccolade.objects.bulk_create(rows, ignore_conflicts=True)
    return len(rows)
