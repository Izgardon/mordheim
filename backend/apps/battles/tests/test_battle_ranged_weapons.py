"""The Ranged helper's weapons (William, 10 Dec 2026: "only allow you to choose your models that have a ranged weapon
and then to try and get the strength of that ranged weapon as ranged attacks dont use the models strength"): in the
battle rosters each Ranged or Blackpowder weapon carries its shot's strength as printed and as read
(battles/services/ranged.py), read with the copy at no extra query."""

from django.db import connection
from django.test import SimpleTestCase
from django.test.utils import CaptureQueriesContext

from apps.items.models import Item
from apps.warbands.models import Henchman, HenchmenGroup, Hero

from ..services.ranged import read_strength
from .battle_support import BattleTestCase


class ReadStrengthTests(SimpleTestCase):
    def test_a_number_is_fixed(self):
        self.assertEqual(read_strength("4"), {"fixed": 4, "userPlus": None})

    def test_as_user_is_the_users_strength_with_its_step(self):
        self.assertEqual(read_strength("As user"), {"fixed": None, "userPlus": 0})
        self.assertEqual(read_strength("As user +1"), {"fixed": None, "userPlus": 1})
        self.assertEqual(read_strength("as user -1"), {"fixed": None, "userPlus": -1})

    def test_a_close_combat_and_ranged_weapon_reads_its_ranged_half(self):
        self.assertEqual(read_strength("As user/4", 'Close Combat/10"'), {"fixed": 4, "userPlus": None})

    def test_text_it_cannot_read_reads_as_neither(self):
        for text in ("Special", "Varies", "", "6 (under the hole), 3 in the area", "As user +?"):
            with self.subTest(text=text):
                self.assertEqual(read_strength(text), {"fixed": None, "userPlus": None})


def weapon(name: str, subtype: str, strength: str) -> Item:
    return Item.objects.create(name=name, type="Weapon", subtype=subtype, strength=strength, range='6"')


class RangedWeaponsRosterTests(BattleTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.bow = weapon("Short Bow", "Ranged", "3")
        self.axe = weapon("Hunter's Throwing Axe", "Ranged", "As user +1")
        self.pistol = weapon("Pistol", "Blackpowder", "4")
        self.hero = Hero.objects.create(warband=self.warband, name="Gunther", unit_type="Champion")
        for item in (self.bow, self.axe, self.sword):
            self.hero.hero_items.create(item=item, cost=5)
        self.group = HenchmenGroup.objects.create(warband=self.warband, name="Lads", unit_type="Warrior")
        self.group.henchmen_group_items.create(item=self.pistol, cost=15)
        Henchman.objects.create(group=self.group, name="Lad")

    def roster(self, battle_id: int) -> dict:
        return dict(self.ok(self.get_as(self.viewer, self.url(battle_id, "rosters"))).data[str(self.player.id)])

    def test_a_ranged_weapon_carries_its_strength_and_any_other_item_nothing(self):
        roster = self.roster(self.to_prebattle())
        hero = next(unit for unit in roster["heroes"] if unit["id"] == self.hero.id)
        items = {item["name"]: item for item in hero["items"]}
        self.assertEqual(items["Short Bow"]["ranged"], {"strength": "3", "fixed": 3, "userPlus": None})
        self.assertEqual(
            items["Hunter's Throwing Axe"]["ranged"], {"strength": "As user +1", "fixed": None, "userPlus": 1}
        )
        self.assertNotIn("ranged", items[self.sword.name])
        group = next(group for group in roster["henchmenGroups"] if group["id"] == self.group.id)
        self.assertEqual(group["members"][0]["items"][0]["ranged"], {"strength": "4", "fixed": 4, "userPlus": None})

    def test_the_weapons_cost_no_query(self):
        battle_id = self.to_prebattle()
        self.roster(battle_id)  # the first read in a minute also writes presence

        def count() -> int:
            with CaptureQueriesContext(connection) as captured:
                self.roster(battle_id)
            return len(captured)

        with_weapons = count()
        self.hero.hero_items.all().delete()
        self.group.henchmen_group_items.all().delete()
        self.assertEqual(count(), with_weapons)
