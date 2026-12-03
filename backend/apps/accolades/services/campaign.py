"""Checking the campaign accolades: when a battle ends, when a player's Injuries step locks in (a Dead result there makes
a take-down a kill: battles/services/postbattle/dead_kills.py), and when a bounty is paid (Bounty Hunter).

Each award is written once (one row per unit, code and key, so a check that finds it again writes nothing) and never
taken back. Veteran takes Seasoned's place: a Seasoned already written is kept for the chronicle, marked replaced.
"""

from collections.abc import Iterable

from django.utils import timezone

from apps.battles.models import Battle, BattleParticipant
from apps.battles.services.fighters import Unit
from apps.bounties.models import Bounty, BountyClaim
from apps.warbands.services.battle_record import on_record

from ..campaign import CampaignAward, campaign_awards
from ..models import UnitAccolade
from .awarding import campaign_awarding, counts, unit_columns
from .history import read_history


def _row(award: CampaignAward, campaign_id: int) -> UnitAccolade:
    holder = award.holder
    return UnitAccolade(
        campaign_id=campaign_id,
        warband_id=holder.warband_id,
        unit_key=holder.key,
        unit_name=holder.name[:120],
        code=award.code,
        key=award.key,
        battle_id=award.battle_id,
        earned_at=timezone.now(),
        **holder.columns,
    )


def write_campaign_awards(campaign_id: int, awards: list[CampaignAward]) -> None:
    """The awards not written yet (the caller holds the transaction); a Veteran's Seasoned marked replaced."""
    rows = [_row(award, campaign_id) for award in awards]
    UnitAccolade.objects.bulk_create(rows, ignore_conflicts=True)
    veterans = [row.unit_key for row in rows if row.code == "veteran"]
    if veterans:
        UnitAccolade.objects.filter(unit_key__in=veterans, code="seasoned", replaced=False).update(replaced=True)


def check_after_battle(battle: Battle, participants: Iterable[BattleParticipant] | None = None) -> None:
    """The campaign accolades of the units of every warband on the battle's record, once it may award them
    (`participants`: all of the battle's, when the caller has read them)."""
    campaign = campaign_awarding(battle)
    if campaign is None or not counts(campaign, battle):
        return
    if participants is None:
        warband_ids = list(on_record().filter(battle_id=battle.id).values_list("warband_id", flat=True))
    else:
        left = BattleParticipant.LEFT_STATUSES
        warband_ids = [row.warband_id for row in participants if not row.removed_from_record and row.status not in left]
    if not warband_ids:
        return
    history = read_history(campaign, warband_ids)
    write_campaign_awards(campaign.id, campaign_awards(history, battle.id))


def check_bounty(bounty: Bounty, claim: BountyClaim) -> None:
    """Bounty Hunter for the unit whose take-down a paid claim names, when it names a battle played in the app."""
    battle = claim.battle
    campaign = campaign_awarding(battle) if battle is not None else None
    if campaign is None or battle is None or not counts(campaign, battle):
        return
    unit = Unit(claim.unit_name, claim.unit_kind, claim.hero_id, claim.henchman_id, claim.group_id, claim.hireling_id)
    if (columns := unit_columns(unit)) is None:
        return
    UnitAccolade.objects.bulk_create(
        [
            UnitAccolade(
                campaign_id=campaign.id,
                warband_id=claim.claimant_warband_id,
                unit_name=claim.unit_name[:120],
                code="bounty_hunter",
                key=f"bounty:{bounty.id}",
                battle_id=battle.id,
                **columns,
            )
        ],
        ignore_conflicts=True,
    )
