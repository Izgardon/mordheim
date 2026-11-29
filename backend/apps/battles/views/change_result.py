"""Changing an ended battle's result from Settings > Battles (William, 29 Nov 2026: "Yes in settings page changing a
result would be helpful"): the campaign's owner and admins only (capability `change_results`; William, 18 Nov 2026:
"lets make it changeable in the battle section of settings for owner and admin, nowhere else"), so a player granted
manage_battles is refused. GET is what the dialog offers; POST changes it (services/change_result.py)."""

from rest_framework.request import Request
from rest_framework.response import Response

from apps.realtime.services import send_warband_changed, sender_socket_id

from ..models import Battle
from ..services.access import is_campaign_staff
from ..services.broadcast import ALL
from ..services.change_result import change_result, result_choices
from ..services.errors import BattleError
from ..services.postbattle.guides import postbattle_guides
from ..validation.results import parse_results
from .base import BattleWriteView, Scope, Unchanged, Written
from .rules import only, refused

NOT_ENDED = "Only an ended battle's result can be changed"


def staff_only(scope: Scope) -> Response | None:
    if is_campaign_staff(scope.battle):
        return None
    detail = "Only the campaign's owner and admins can change a battle's result"
    return refused(detail, code="change_results_not_allowed", status=403)


RULES = (staff_only, only((Battle.STATUS_ENDED,), NOT_ENDED, code="battle_not_ended"))


class CampaignBattleChangeResultView(BattleWriteView):
    """GET: each warband still in the battle with its result now. POST `{"winners": [...], "losers": [...]}` (an
    empty `winners` is "No winner"): the battle's result becomes this one, and its record follows."""

    in_battle = False  # the owner or an admin needn't have played in it
    battle_related = ("campaign__settings",)  # the guides of a player still in his aftermath
    rules = RULES

    def get(self, request: Request, campaign_id: int, battle_id: int) -> Response:
        scope = self.read(request, campaign_id, battle_id)
        if isinstance(scope, Response):
            return scope
        if (refusal := self.refusal(scope)) is not None:
            return refusal
        return Response(result_choices(scope.battle))

    def parse(self, request: Request):
        try:
            return parse_results(request.data)
        except BattleError as refusal:
            return refusal.response()

    def act(self, scope: Scope):
        changed = change_result(scope.battle, self.input, scope.user)
        if not changed.events:
            return Unchanged()
        socket_id = sender_socket_id(scope.request)
        for warband_id in changed.warband_ids:
            # its wins, losses and log changed: other members' open pages of it read it again, after commit
            send_warband_changed(scope.battle.campaign_id, warband_id, socket_id)
        # a player still in his aftermath: what it suggests follows the winners (the leader's win, a die)
        guides = postbattle_guides(scope.battle)
        return Written(
            changed.events, changed=ALL, body=guides.answer_for(scope.user.id), postbattle=guides.broadcast()
        )
