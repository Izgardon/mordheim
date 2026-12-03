"""Campaign accolades (William, 3 Dec 2026): checked when a battle ends, after an Injuries step locks in and when a bounty
is paid, from battles played in the app since the campaign had accolades, and written once (Veteran replacing
Seasoned)."""

from typing import Any

from apps.accolades.models import UnitAccolade
from apps.accolades.services.campaign import check_after_battle
from apps.accolades.services.history import read_history
from apps.battles.models import Battle
from apps.battles.services.lifecycle import end_battle
from apps.bounties.models import Bounty, BountyClaim
from apps.bounties.services.payment import pay
from apps.items.models import Item, ItemAvailability
from apps.special.models import Special
from apps.warbands.models import HenchmanItemGap, HenchmenGroupItem, HeroItem, HeroSpecial

from .support import START, AccoladeTestCase


class CampaignAccoladeTests(AccoladeTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.a, self.s, self.g = f"hero:{self.abbess.id}", f"henchman:{self.ana.id}", f"hireling:{self.gorg.id}"
        self.rats = [f"hero:{hero.id}" for hero in (self.skritch, self.rat, self.brute, self.youngblood)]

    def played(self, monks_out: list[str] | None = None, postbattle: dict | None = None, **kw: Any) -> Battle:
        battle = self.battle([self.warband.id], **kw)
        monks = [self.a, self.s, self.g]
        self.fighter(battle, self.player, self.warband, monks, monks_out or [], postbattle_json=postbattle or {})
        self.fighter(battle, self.rival, self.rival_warband, self.rats, [])
        return battle

    def earned(self, unit_key: str, **filters: Any) -> list[str]:
        rows = UnitAccolade.objects.filter(unit_key=unit_key, **filters).order_by("code", "key")
        return [row.code for row in rows]

    def test_seasoned_then_veteran_in_its_place(self):
        battles = [self.played() for _ in range(5)]
        check_after_battle(battles[-1])
        self.assertEqual(self.earned(self.a), ["seasoned", "unscathed"])
        seasoned = UnitAccolade.objects.get(unit_key=self.a, code="seasoned")
        self.assertEqual(seasoned.battle_id, battles[4].id)
        self.assertEqual(self.earned(self.s), ["seasoned", "unscathed"])  # a henchman earns his own

        battles = [self.played() for _ in range(5)]
        check_after_battle(battles[-1])
        check_after_battle(battles[-1])  # again: nothing more
        self.assertEqual(self.earned(self.a, replaced=False), ["unscathed", "unscathed", "veteran"])
        self.assertTrue(UnitAccolade.objects.get(unit_key=self.a, code="seasoned").replaced)

    def test_a_run_is_broken_by_going_out_of_action(self):
        for out in ([], [], [self.a], [], [], [], []):
            battle = self.played(monks_out=out)
        check_after_battle(battle)
        self.assertEqual(self.earned(self.a), ["seasoned"])  # 4 in a row after the fall: no run of 5
        self.assertEqual(self.earned(self.g), ["seasoned", "unscathed"])

    def test_a_reported_result_never_counts(self):
        for _ in range(3):
            self.played()
        self.played(flow_type=Battle.FLOW_TYPE_REPORTED_RESULT)  # the fifth, but no game in the app
        battle = self.played()
        check_after_battle(battle)
        self.assertEqual(self.earned(self.a), [])

    def test_reaper_nemesis_and_avenger(self):
        first = self.played()
        dead_ana = {
            "victim_kind": "henchman",
            "victim_henchman": self.ana,
            "victim_group": self.sisters,
            "victim_warband": self.warband,
            "victim_name": "Ana",
        }
        self.kill(first, self.skritch, dead_ana, killed=True)  # Skritch killed one of the Monks
        self.kill(first, self.gorg, self.brute)
        second = self.played()
        self.kill(second, self.gorg, self.brute)  # the same enemy in a second battle: Nemesis
        self.kill(second, self.abbess, self.skritch, killed=True)  # and Skritch killed in turn: Avenger
        for victim in (self.rat, self.youngblood, self.brute, self.rat):
            self.kill(second, self.abbess, victim, killed=True)
        check_after_battle(second)

        self.assertEqual(self.earned(self.g), ["nemesis"])
        self.assertEqual(UnitAccolade.objects.get(unit_key=self.g).key, f"enemy:hero:{self.brute.id}")
        self.assertEqual(self.earned(self.a), ["avenger", "reaper"])
        self.assertEqual(UnitAccolade.objects.get(code="avenger").key, f"enemy:hero:{self.skritch.id}")

    def test_defied_death_and_battle_scarred(self):
        lived = {
            "aftermath": {"applied": ["injuries"]},
            "unit_results": {self.a: {"serious_injury_rolls": [{"rolls": [3]}], "dead": False}},
        }
        for _ in range(3):
            battle = self.played(monks_out=[self.a], postbattle=lived)
        for name in ("Old Battle Wound", "Leg Wound", "Hand Injury"):
            HeroSpecial.objects.create(hero=self.abbess, special=Special.objects.create(name=name, category="injury"))
        check_after_battle(battle)
        self.assertEqual(self.earned(self.a), ["battle_scarred", "defied_death"])

    def test_gilded_counts_the_items_prices_not_what_was_paid(self):
        armour = Item.objects.create(name="Gromril Armour", type="Armour")
        ItemAvailability.objects.create(item=armour, cost=150, rarity=11)
        sword = Item.objects.create(name="Ithilmar Sword", type="Weapon")
        ItemAvailability.objects.create(item=sword, cost=400, rarity=None)
        ItemAvailability.objects.create(item=sword, cost=900, rarity=12)  # a rarer row: not its usual price
        HeroItem.objects.create(hero=self.abbess, item=armour, cost=0)  # what was paid counts for nothing
        HeroItem.objects.create(hero=self.abbess, item=sword, cost=0)
        row = HenchmenGroupItem.objects.create(henchmen_group=self.sisters, item=sword)
        HenchmenGroupItem.objects.create(henchmen_group=self.sisters, item=armour)
        battle = self.played()
        check_after_battle(battle)
        self.assertEqual(self.earned(self.a), ["gilded"])
        self.assertEqual(self.earned(self.s), ["gilded"])  # his share of the group's kit
        UnitAccolade.objects.filter(unit_key=self.s).delete()
        HenchmanItemGap.objects.create(henchman=self.ana, group_item=row, reason="lost")
        check_after_battle(battle)
        self.assertEqual(self.earned(self.s), [])

    def test_wanted_and_bounty_hunter(self):
        bounty = Bounty.objects.create(
            campaign=self.campaign,
            target_hero=self.abbess,
            target_name="Abbess",
            target_warband=self.warband,
            target_warband_name="Monks",
            posted_by_warband=self.rival_warband,
            posted_by_user=self.rival,
            amount=50,
        )
        Bounty.objects.filter(id=bounty.id).update(created_at=START)
        for _ in range(3):
            battle = self.played()
        check_after_battle(battle)
        self.assertEqual(self.earned(self.a), ["wanted"])

        on_skritch = Bounty.objects.create(
            campaign=self.campaign,
            target_hero=self.skritch,
            target_name="Skritch",
            target_warband=self.rival_warband,
            target_warband_name="Rats",
            posted_by_warband=self.warband,
            posted_by_user=self.player,
            amount=20,
        )
        claim = BountyClaim.objects.create(
            bounty=on_skritch,
            claimant_warband=self.rival_warband,
            claimant_user=self.rival,
            unit_kind="hero",
            hero=self.rat,
            unit_name="Rat",
            battle=battle,
        )
        pay(on_skritch, claim)
        hunter = UnitAccolade.objects.get(code="bounty_hunter")
        self.assertEqual(
            (hunter.unit_key, hunter.key, hunter.battle_id),
            (f"hero:{self.rat.id}", f"bounty:{on_skritch.id}", battle.id),
        )

    def test_the_history_is_read_in_a_fixed_number_of_queries(self):
        battle = self.played()
        HeroItem.objects.create(hero=self.abbess, item=Item.objects.create(name="Club", type="Weapon"))
        with self.assertNumQueries(5):
            read_history(self.campaign, [self.warband.id, self.rival_warband.id])
        for _ in range(6):
            battle = self.played(monks_out=[self.s])
            self.kill(battle, self.gorg, self.brute, killed=True)
        HeroItem.objects.create(hero=self.skritch, item=Item.objects.create(name="Axe", type="Weapon"))
        with self.assertNumQueries(5):
            read_history(self.campaign, [self.warband.id, self.rival_warband.id])

    def test_ending_a_battle_checks_them(self):
        for _ in range(4):
            self.played()
        battle = self.played()
        Battle.objects.filter(id=battle.id).update(status=Battle.STATUS_POSTBATTLE, ended_at=None)
        battle.refresh_from_db()
        end_battle(battle, self.owner, [])
        self.assertIn("seasoned", self.earned(self.a))
        self.assertIsNotNone(battle.ended_at)
