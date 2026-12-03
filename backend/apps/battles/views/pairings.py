"""Who plays whom (William, 3 Dec 2026: "Who plays who could be good as a button/view in the battle modal when
initiating one. It should take everyone into account and consider multiplayer battles as well."): suggested games
for the Start a battle dialog, read only (services/pairings.py, services/pairings_read.py)."""

from rest_framework.request import Request
from rest_framework.response import Response

from apps.campaigns.views.base import CampaignScopedView

from ..services.pairings_read import pairings_for


class CampaignPairingsView(CampaignScopedView):
    """GET: every active warband with its lines, the reader's best games and a full round (seven queries)."""

    rules = {"GET": "suggest_pairings"}

    def get(self, request: Request, campaign_id: int) -> Response:
        return Response(pairings_for(campaign_id, self.access.user_id))
