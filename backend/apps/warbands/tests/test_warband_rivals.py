"""A warband's rivals on its Battles tab (William, 16 Dec 2026): the Arch-enemy (the warband that took out the most of
its models over the campaign), the Butcher (the enemy unit that took out the most) and its Favourite victims (the
warband it took out the most of), each ranked by out of actions with the deaths beside, in a fixed number of queries."""

from django.utils import timezone

from apps.battles.models import Battle, BattleKill
from apps.core.testing import count_get_queries
from apps.warbands.models import Henchman

from .roster_support import HENCHMEN, HERO, make_unit, record_kill
from .test_warband_battles import WarbandBattlesTestCase


class WarbandRivalsTests(WarbandBattlesTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.url = f"/api/warbands/{self.warband.id}/battles/"
        self.fight = self.battle(winners=[self.rival], others=(self.third,))
        self.ours = make_unit(HERO, self.warband, name="Aldric")
        self.ogre = make_unit(HERO, self.rival, name="Grukk", unit_type="Ogre")
        self.beast = make_unit(HERO, self.third, name="Fang", unit_type="Wolf")

    def rivals(self) -> dict:
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200, response.data)
        rivals: dict = response.data["rivals"]
        return rivals

    def test_none_until_someone_is_taken_out(self):
        self.assertEqual(self.rivals(), {"arch_enemy": None, "butcher": None, "victims": None})

    def test_ranks_by_out_of_actions_then_deaths(self):
        record_kill(self.fight, self.ogre, "Hans", self.warband, killed=True)
        record_kill(self.fight, self.ogre, "Jorg", self.warband)
        record_kill(self.fight, self.beast, "Otto", self.warband)
        record_kill(self.fight, self.beast, "Karl", self.warband)  # a tie on out of actions: Grukk's death wins
        record_kill(self.fight, self.ours, "Fang", self.third, killed=True)

        rivals = self.rivals()

        self.assertEqual(rivals["arch_enemy"], {"warband_id": self.rival.id, "name": "Rats", "taken_out": 2, "dead": 1})
        self.assertEqual(
            rivals["butcher"],
            {
                "name": "Grukk",
                "type": "Ogre",
                "warband_id": self.rival.id,
                "warband_name": "Rats",
                "taken_out": 2,
                "dead": 1,
            },
        )
        self.assertEqual(rivals["victims"], {"warband_id": self.third.id, "name": "Beasts", "taken_out": 1, "dead": 1})

    def test_a_henchman_is_the_butcher_by_his_own_name_now(self):
        group = make_unit(HENCHMEN, self.rival, members=("Skritt",))
        member = Henchman.objects.get(group=group)
        record_kill(self.fight, member, "Hans", self.warband)
        Henchman.objects.filter(id=member.id).update(name="Skritt the Sly")

        butcher = self.rivals()["butcher"]
        self.assertEqual((butcher["name"], butcher["type"]), ("Skritt the Sly", "Trooper"))

    def test_leaves_out_undone_kills_cancelled_battles_its_own_and_creatures(self):
        record_kill(self.fight, self.ogre, "Hans", self.warband, voided_at=timezone.now())
        cancelled = self.battle(winners=[], status=Battle.STATUS_CANCELED)
        record_kill(cancelled, self.ogre, "Jorg", self.warband)
        own = make_unit(HERO, self.warband, name="Traitor")
        record_kill(self.fight, own, "Aldric", self.warband)  # one of his own
        record_kill(self.fight, self.ours, "Giant Rat")  # a creature or someone typed in: no warband

        self.assertEqual(self.rivals(), {"arch_enemy": None, "butcher": None, "victims": None})

    def test_a_battle_still_being_fought_counts_once_its_killer_has_left_it(self):
        live = self.battle(winners=[], status=Battle.STATUS_ACTIVE, others=(self.third,))
        record_kill(live, self.ogre, "Hans", self.warband)
        self.assertIsNone(self.rivals()["arch_enemy"])

        live.participants.filter(warband=self.rival).update(status="finished_battle")
        self.assertEqual(self.rivals()["arch_enemy"]["taken_out"], 1)

    def test_reads_in_a_fixed_number_of_queries(self):
        record_kill(self.fight, self.ogre, "Hans", self.warband)
        few = count_get_queries(self.client, self.url)
        for name in ("Jorg", "Otto", "Karl"):
            record_kill(self.fight, self.beast, name, self.warband, killed=True)
            record_kill(self.fight, self.ours, name, self.third)
        self.assertEqual(BattleKill.objects.count(), 7)

        self.assertEqual(count_get_queries(self.client, self.url), few)
