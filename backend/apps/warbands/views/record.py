"""A warband's battles: the last ten for its header's Record window, every one for its Battles tab, and one of them
with the notes written in it."""

from rest_framework.exceptions import NotFound
from rest_framework.request import Request
from rest_framework.response import Response

from apps.warbands.access import can_edit_warband
from apps.warbands.services.battle_notes import warband_battle
from apps.warbands.services.battle_record import warband_battles, warband_record

from .base import WarbandScopedView


class WarbandRecordView(WarbandScopedView):
    """GET warbands/<id>/record/: its last ten ended battles, newest first, each with its number, the other warbands
    and its result (services/battle_record.py: two queries); any member reads it, as the warband."""

    def get(self, request: Request, warband_id: int) -> Response:
        return Response(warband_record(self.warband))


class WarbandBattlesView(WarbandScopedView):
    """GET warbands/<id>/battles/: every ended battle of its record, newest first, as the Record window lists them, and
    `can_read_notes`: whether the reader may open one for its notes (whoever may edit the warband). Any member."""

    def get(self, request: Request, warband_id: int) -> Response:
        can_read_notes = can_edit_warband(request.user, self.warband, self.membership)
        return Response({"battles": warband_battles(self.warband), "can_read_notes": can_read_notes})


class WarbandBattleView(WarbandScopedView):
    """GET warbands/<id>/battles/<battle>/: one of them with the notes written on its units and, for its player
    alone, his battle notes (services/battle_notes.py). Whoever may edit the warband; 404 for a battle not on it."""

    rules = {"GET": "edit"}

    def get(self, request: Request, warband_id: int, battle_id: int) -> Response:
        found = warband_battle(self.warband, battle_id, request.user.id)
        if found is None:
            raise NotFound("Not found")
        return Response(found)
