"""The battle accolades one take-down in the fight earns as the fight stands (William, 10 Dec 2026: the accolade a kill
earns drops onto the killer's card as its medal).

The kill's `unit_kill_recorded` event carries their codes as `accolades`, so the kill's answer and its broadcast both
say so, and nothing else is written for them: a battle's accolades are written when it ends, with its pivotal moments
(apps/accolades/battle.py), where an undone kill takes them back. Only where the battle would award them: an enemy of
another warband taken out in the fight by one of a warband's own, in a battle played in the app, in a campaign that
has accolades on.
"""

from typing import Any

from apps.battles.models import Battle, BattleEvent
from apps.battles.models.kill import ROW_KINDS
from apps.battles.services.kills import live_kills
from apps.campaigns.models import CampaignSettings
from apps.campaigns.models.campaign import WORKSHOP

from ..battle import earned_at


def _may_earn(battle: Battle, payload: dict[str, Any]) -> bool:
    """What the event says already rules out (no query): a kill after the fight, a killer who is no warband's own row,
    a victim who is no enemy."""
    killer, victim = payload.get("killer") or {}, payload.get("victim") or {}
    return (
        battle.flow_type == Battle.FLOW_TYPE_NORMAL
        and payload.get("source") == "battle"
        and killer.get("unit_type") in ROW_KINDS
        and victim.get("warband_id") is not None
        and victim.get("warband_id") != killer.get("warband_id")
    )


def _awards(campaign_id: int) -> bool:
    """The campaign has accolades on and is no workshop (apps/accolades/services/awarding.py: campaign_awarding)."""
    settings = CampaignSettings.objects.filter(campaign_id=campaign_id, accolades=True)
    return settings.exclude(campaign__kind=WORKSHOP).exists()


def carry_accolades(battle: Battle, event: dict[str, Any]) -> None:
    """Adds to a just-written kill event (serialised) the codes of the accolades its take-down earns: one read of the
    battle's live kills, and only when it earns any, the campaign's settings and the event's update."""
    payload = event.get("payload_json") or {}
    if not _may_earn(battle, payload):
        return
    kills = list(live_kills(battle.id))
    kill = next((entry for entry in kills if entry.event_id == event["id"]), None)
    codes = earned_at(kill, kills) if kill is not None else []
    if not codes or not _awards(battle.campaign_id):
        return
    event["payload_json"] = {**payload, "accolades": codes}
    BattleEvent.objects.filter(id=event["id"]).update(payload_json=event["payload_json"])
