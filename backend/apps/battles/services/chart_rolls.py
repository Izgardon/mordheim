"""Random happenings: a campaign chart the battle rolls (William, 2 Dec 2026: "we have imported all the charts for
each campaign type if they offer one, so it should be an easy enough thing to get into battle mode cleanly if we can
flag the correct chart").

A chart flagged `battle_roll` (`game_start` or `each_turn`, campaigns/models/charts.py) is rolled by a player in the
fight, or by one still in its pre-battle, where the game's own charts are rolled (William, 10 Dec 2026: "can we move
start of the game rolls like weather into the pre battle"), with the app's dice or the faces he rolled at the table. The server totals them, finds the result the total
lands on (campaigns/services/chart_lookup.py) and writes a `chart_rolled` event, which the battle's broadcast carries
to every player and the feed shows. The event names the result's row rather than carrying its text, so the message
stays small: the screens read the text from the campaign's charts, which they hold. Nothing is applied to a unit.
"""

from typing import Any

from apps.campaigns.models import CampaignChart
from apps.campaigns.services.chart_lookup import roll_total, row_for

from ..models import Battle, BattleEvent
from .errors import Refused
from .events import append_event

NOT_A_BATTLE_CHART = "That chart isn't rolled in battle."


def chart_roll_request(data: Any) -> tuple[int, list[int]]:
    """The chart and the faces `chart-rolls/` was sent; ValueError with the message to answer."""
    chart_id, faces = data.get("chart_id"), data.get("faces")
    if not isinstance(chart_id, int) or isinstance(chart_id, bool):
        raise ValueError("chart_id must be a chart's id")
    if not isinstance(faces, list) or not faces or len(faces) > 3:
        raise ValueError("faces must be the dice rolled, one number each")
    if not all(isinstance(face, int) and not isinstance(face, bool) for face in faces):
        raise ValueError("faces must be the dice rolled, one number each")
    return chart_id, faces


def battle_chart(campaign_id: int, chart_id: int) -> CampaignChart:
    """One of the campaign's own charts flagged for battle, with its results (two queries)."""
    chart = (
        CampaignChart.objects.filter(
            campaign_id=campaign_id, id=chart_id, rule__isnull=True, row__isnull=True, location__isnull=True
        )
        .exclude(battle_roll="")
        .prefetch_related("rows")
        .first()
    )
    if chart is None:
        raise Refused(NOT_A_BATTLE_CHART, code="not_a_battle_chart", status=404)
    return chart


def roll_chart(battle: Battle, chart_id: int, faces: list[int], actor: Any) -> dict:
    """The roll as the battle's event: the chart, the dice, the total and the result it lands on (none when no result
    holds it), in the round it was rolled."""
    chart = battle_chart(battle.campaign_id, chart_id)
    try:
        total = roll_total(chart.dice, faces)
    except ValueError as refused:
        raise Refused(str(refused), code="bad_roll") from None
    row = row_for(chart.rows.all(), total)
    payload = {
        "chart_id": chart.id,
        "title": chart.title,
        "when": chart.battle_roll,
        "dice": chart.dice,
        "faces": faces,
        "total": total,
        "round": battle.round,
        "row": {"id": row.id, "result": row.result, "name": row.name} if row else None,
    }
    return append_event(battle, BattleEvent.TYPE_CHART_ROLLED, actor_user=actor, payload=payload)
