"""Random happenings in battle: a flagged campaign chart rolled by a player in the fight (services/chart_rolls.py)."""

from rest_framework import status
from rest_framework.response import Response

from ..services.chart_rolls import chart_roll_request, roll_chart
from .base import BattleWriteView, Scope, Written
from .combat import CampaignBattleUnitOoaView


class CampaignBattleChartRollView(BattleWriteView):
    """POST chart-rolls/ {chart_id, faces}: the dice rolled (by the app or at the table) on one of the campaign's
    charts flagged for battle, looked up by the server and posted to every player's battle feed."""

    rules = CampaignBattleUnitOoaView.rules  # an active battle, by a player still fighting it

    def parse(self, request):
        try:
            return chart_roll_request(request.data)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=400)

    def act(self, scope: Scope):
        chart_id, faces = self.input
        event = roll_chart(scope.battle, chart_id, faces, scope.user)
        return Written([event], status=status.HTTP_201_CREATED)
