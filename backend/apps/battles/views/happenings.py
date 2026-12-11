"""Random happenings in battle: a flagged campaign chart rolled by a player in the fight, or by one still in its
pre-battle, where the game's own rolls (the weather) are made (services/chart_rolls.py)."""

from rest_framework import status
from rest_framework.response import Response

from ..models import Battle, BattleParticipant
from ..services.chart_rolls import chart_roll_request, roll_chart
from .base import BattleWriteView, Scope, Written
from .combat import NOT_IN_BATTLE
from .rules import only, only_player, refuse_player

NOT_ROLLED_NOW = "Charts are rolled before or during the fight"

_in_pre_battle = refuse_player(
    BattleParticipant.LEFT_STATUSES, "You are no longer in this battle", code="not_in_battle"
)
_fighting = only_player((BattleParticipant.STATUS_IN_BATTLE,), NOT_IN_BATTLE)


def _still_in_it(scope: Scope) -> Response | None:
    """Before the fight, a player who hasn't left its pre-battle (William, 10 Dec 2026: "move start of the game rolls
    like weather into the pre battle"); during it, a player still fighting."""
    return _in_pre_battle(scope) if scope.battle.status == Battle.STATUS_PREBATTLE else _fighting(scope)


class CampaignBattleChartRollView(BattleWriteView):
    """POST chart-rolls/ {chart_id, faces}: the dice rolled (by the app or at the table) on one of the campaign's
    charts flagged for battle, looked up by the server and posted to every player's battle feed."""

    rules = (only((Battle.STATUS_PREBATTLE, Battle.STATUS_ACTIVE), NOT_ROLLED_NOW), _still_in_it)

    def parse(self, request):
        try:
            return chart_roll_request(request.data)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)

    def act(self, scope: Scope):
        chart_id, faces = self.input
        event = roll_chart(scope.battle, chart_id, faces, scope.user)
        return Written([event], status=status.HTTP_201_CREATED)
