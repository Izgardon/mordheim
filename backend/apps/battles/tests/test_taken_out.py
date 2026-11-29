"""A unit's out-of-action count (William, 29 Nov 2026: "Kills should be called Out of actions in a unit cards kill
modal and should be recorded as soon as you leave a battle, not after all teams have readied up").

His card reads it from battle_kill (services/taken_out.py): his live take-downs of the battles his player has left the
fight of, or that ended. Nothing waits for an aftermath step, and none of them counts it again.
"""

from typing import Any

from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.warbands.models import HenchmenGroup, Hero

from .battle_support import BattleTestCase, draft, unit_result


class TakenOutTests(BattleTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.abbess = Hero.objects.create(warband=self.warband, name="Abbess", unit_type="Matriarch", is_leader=True)
        self.group = HenchmenGroup.objects.create(warband=self.warband, name="Sisters", unit_type="Sister")
        self.sister = self.group.henchmen.create(name="Agnes")
        self.rat = Hero.objects.create(warband=self.rival, name="Rat", unit_type="Assassin")
        self.runt = Hero.objects.create(warband=self.rival, name="Runt", unit_type="Verminkin")
        self.a, self.s = f"hero:{self.abbess.id}", f"henchman:{self.sister.id}"
        self.r, self.u = f"hero:{self.rat.id}", f"hero:{self.runt.id}"
        self.battle_id = self.to_active({self.player: [self.a, self.s], self.viewer: [self.r, self.u]})
        self.ok(self.kill(self.player, self.battle_id, self.a, self.r), 201)
        self.ok(self.kill(self.player, self.battle_id, self.s, self.u), 201)

    def sheet(self) -> dict[str, Any]:
        data: dict[str, Any] = self.ok(self.get_as(self.player, f"/api/warbands/{self.warband.id}/sheet/")).data
        return data

    def counts(self) -> tuple[int, int]:
        """(the Abbess's count, Agnes's count) as the warband's cards read them."""
        sheet = self.sheet()
        abbess = next(hero for hero in sheet["heroes"] if hero["id"] == self.abbess.id)
        [group] = [group for group in sheet["henchmen_groups"] if group["id"] == self.group.id]
        [agnes] = group["henchmen"]
        return abbess["taken_out"], agnes["taken_out"]

    def test_take_downs_count_as_soon_as_their_player_leaves_the_fight(self):
        self.assertEqual(self.counts(), (0, 0))  # still fighting

        self.ok(self.finish_mine(self.player, self.battle_id, "won"))

        self.assertEqual(self.counts(), (1, 1))  # the rival still fights; no aftermath step has been pressed

    def test_a_battle_ended_while_he_still_fought_counts_them_too(self):
        self.finish(self.battle_id, [self.warband])  # the manager's End: everyone leaves the fight at once

        self.assertEqual(self.counts(), (1, 1))

    def test_an_undo_after_leaving_the_fight_takes_one_off(self):
        self.ok(self.finish_mine(self.player, self.battle_id, "won"))
        kill = next(event for event in self.ok(self.get_as(self.player, self.url(self.battle_id, "state"))).data["events"] if event["type"] == "unit_kill_recorded")  # fmt: skip

        self.ok(self.post_as(self.player, f"{self.url(self.battle_id, 'events')}{kill['id']}/void/"))

        self.assertEqual(sum(self.counts()), 1)

    def test_the_aftermath_never_counts_them_again(self):
        self.ok(self.finish_mine(self.player, self.battle_id, "won"))
        results = {key: unit_result(key) for key in (self.a, self.s)}

        self.ok(self.finalize(self.player, self.battle_id, draft(results)))

        self.assertEqual(self.counts(), (1, 1))

    def test_the_sheet_reads_them_in_the_same_queries_however_many_there_are(self):
        self.ok(self.finish_mine(self.player, self.battle_id, "won"))
        url = f"/api/warbands/{self.warband.id}/sheet/"

        def queries() -> int:
            with CaptureQueriesContext(connection) as captured:
                self.ok(self.get_as(self.player, url))
            return len(captured)

        before = queries()
        for victim in (self.r, self.u):
            self.ok(self.kill(self.player, self.battle_id, self.a, victim, source="postbattle"), 201)

        self.assertEqual((queries(), self.counts()[0]), (before, 3))
