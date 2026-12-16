"""A warband's battles: the last ten for its header's Record window, every one for its Battles tab, one of them
with the notes written in it, a post battle's Still to do, and the dead they left (the Fallen tab)."""

from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.request import Request
from rest_framework.response import Response

from apps.battles.models import BattleParticipant
from apps.battles.services.postbattle.still_to_do import NotOnTheList, still_to_do, tick
from apps.warbands.access import can_edit_warband
from apps.warbands.services.battle_notes import warband_battle
from apps.warbands.services.battle_record import warband_battles, warband_record
from apps.warbands.services.fallen import warband_fallen
from apps.warbands.services.rivals import warband_rivals

from .base import WarbandScopedView


class WarbandRecordView(WarbandScopedView):
    """GET warbands/<id>/record/: its last ten ended battles, newest first, each with its number, the other warbands
    and its result (services/battle_record.py: two queries); any member reads it, as the warband."""

    def get(self, request: Request, warband_id: int) -> Response:
        return Response(warband_record(self.warband))


class WarbandBattlesView(WarbandScopedView):
    """GET warbands/<id>/battles/: every ended battle of its record, newest first, as the Record window lists them,
    `can_read_notes`: whether the reader may open one for its notes (whoever may edit the warband), and its `rivals`
    over the campaign (services/rivals.py). Any member."""

    def get(self, request: Request, warband_id: int) -> Response:
        can_read_notes = can_edit_warband(request.user, self.warband, self.membership)
        battles = warband_battles(self.warband)
        return Response({"battles": battles, "can_read_notes": can_read_notes, "rivals": warband_rivals(self.warband)})


class WarbandBattleView(WarbandScopedView):
    """GET warbands/<id>/battles/<battle>/: one of them with the notes written on its units and, for its player
    alone, his battle notes (services/battle_notes.py). Whoever may edit the warband; 404 for a battle not on it."""

    rules = {"GET": "edit"}

    def get(self, request: Request, warband_id: int, battle_id: int) -> Response:
        found = warband_battle(self.warband, battle_id, request.user.id)
        if found is None:
            raise NotFound("Not found")
        return Response(found)


class WarbandStillToDoView(WarbandScopedView):
    """GET warbands/<id>/battles/<battle>/still-to-do/: the After the battle card's Still to do (William, 1 Dec 2026),
    `{rows, can_tick}`, each row a serious injury result of the warband's post battle the app leaves to its player
    (battles/services/postbattle/still_to_do.py); any member reads it, in three queries. POST `{key, done}` ticks or
    unticks one (whoever may edit the warband) and answers the same; 404 for a battle the warband wasn't in."""

    def _participant(self, battle_id: int) -> BattleParticipant:
        found = BattleParticipant.objects.filter(battle_id=battle_id, warband=self.warband).order_by("id").first()
        if found is None:
            raise NotFound("Not found")
        return found

    def _answer(self, rows: list) -> Response:
        return Response({"rows": rows, "can_tick": can_edit_warband(self.request.user, self.warband, self.membership)})

    def get(self, request: Request, warband_id: int, battle_id: int) -> Response:
        return self._answer(still_to_do(self._participant(battle_id)))

    def post(self, request: Request, warband_id: int, battle_id: int) -> Response:
        key, done = request.data.get("key"), request.data.get("done")
        if not isinstance(key, str) or not isinstance(done, bool):
            raise ValidationError({"key": ["Send the row's key and done: true or false."]})
        try:
            return self._answer(tick(self._participant(battle_id).id, key, done))
        except NotOnTheList as refused:
            raise ValidationError({"key": [str(refused)]}) from refused


class WarbandFallenView(WarbandScopedView):
    """GET warbands/<id>/fallen/: the Hall of the Fallen, `{warband, fallen}`, the warband's name and its dead heroes,
    hired swords and dramatis personae, newest death first, each his card as it stood and how he died
    (services/fallen.py: eight queries after the view's, however many). Any member; read only."""

    def get(self, request: Request, warband_id: int) -> Response:
        warband = {"id": self.warband.id, "name": self.warband.name}
        return Response({"warband": warband, "fallen": warband_fallen(self.warband)})
