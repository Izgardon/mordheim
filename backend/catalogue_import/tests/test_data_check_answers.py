"""William's answers to the catalogue data check (docs/review/night-2026-11-30/data-check.md), 1 Dec 2026: the
mechanisms that apply them, and what the committed import holds for each."""

import json
from typing import Any

from django.test import SimpleTestCase

from catalogue_import.fees import SEE_RULES
from catalogue_import.groups import collapse, sides_named
from catalogue_import.item_overrides import set_stats
from catalogue_import.item_subtypes import file_miscellaneous
from catalogue_import.sources import OUT


def out(name: str) -> Any:
    return json.loads((OUT / name).read_text(encoding="utf-8"))


class MechanismTests(SimpleTestCase):
    def test_a_weapons_range_and_strength_come_from_its_decision(self) -> None:
        items = [{"name": "Swivel Gun", "range": "", "strength": ""}]

        set_stats(items, {"Swivel Gun": {"range": '36"', "strength": "5", "why": "its rules"}})

        self.assertEqual((items[0]["range"], items[0]["strength"]), ('36"', "5"))
        with self.assertRaisesMessage(ValueError, "no item Cannon"):
            set_stats(items, {"Cannon": {"range": '48"'}})
        with self.assertRaisesMessage(ValueError, "sets no range or strength"):
            set_stats(items, {"Swivel Gun": {"why": "nothing"}})

    def test_every_miscellaneous_item_is_filed_once(self) -> None:
        items = [{"name": "Rope", "type": "Miscellaneous", "subtype": "Equipment"}, {"name": "Sword", "type": "Weapon"}]

        file_miscellaneous(items, {"_why": "one note", "Gear and Services": ["Rope"]})

        self.assertEqual(items[0]["subtype"], "Gear and Services")
        with self.assertRaisesMessage(ValueError, "Rope is under no subtype"):
            file_miscellaneous(items, {"Consumables": []})
        with self.assertRaisesMessage(ValueError, "no Miscellaneous item Sword"):
            file_miscellaneous(items, {"Consumables": ["Rope", "Sword"]})
        with self.assertRaisesMessage(ValueError, "is under Consumables and Gear and Services"):
            file_miscellaneous(items, {"Consumables": ["Rope"], "Gear and Services": ["Rope"]})

    def test_a_list_within_the_side_its_sentence_names_is_that_side(self) -> None:
        groups = [{"slug": "evil", "members": ["skaven", "undead", "necrarchs"]}]

        self.assertEqual(sides_named("Any evil warband may hire a Slaver."), ["evil"])
        self.assertEqual(collapse(["skaven", "undead"], groups, ["evil"]), [{"group": "evil"}])
        self.assertEqual(collapse(["skaven", "undead"], groups), [{"type": "skaven"}, {"type": "undead"}])
        self.assertEqual(collapse(["skaven", "orc-mob"], groups, ["evil"]), [{"type": "skaven"}, {"type": "orc-mob"}])


class CommittedAnswersTests(SimpleTestCase):
    def setUp(self) -> None:
        templates = {template["slug"]: template for template in out("warband-templates.json")}
        self.fighters = {
            (slug, fighter["key"]): fighter for slug, template in templates.items() for fighter in template["fighters"]
        }
        self.items = {item["name"]: item for item in out("items.json")}

    def test_the_leaders_counts_and_profiles_william_settled(self) -> None:
        leaders = [("merchant-caravans", "merchant"), ("court-of-the-profane-pleasures", "slaaneshi-whipmaster"), ("the-restless-dead", "liche")]  # fmt: skip
        self.assertTrue(all(self.fighters[key]["is_leader"] for key in leaders))
        self.assertEqual(self.fighters[("cursed-dwarves", "cursed-dwarf-priest")]["stats"]["wounds"], 1)
        self.assertEqual(self.fighters[("hobgoblins", "loot-boy")]["max_count"], 4)

    def test_boats_and_fighters_above_their_race_have_none_and_the_big_ones_are_large(self) -> None:
        self.assertIsNone(self.fighters[("drowned-dead", "jolly-boat")]["race"])
        self.assertIsNone(self.fighters[("goblin-raiders", "big-boss")]["race"])
        for key in (("goblin-raiders", "stone-troll"), ("night-goblins-karak-azgal", "troll"), ("necromancer", "undead-golem"), ("wood-elves-the-asrai-way-farers", "wood-spirit")):  # fmt: skip
            with self.subTest(fighter=key):
                fighter = self.fighters[key]
                self.assertTrue(fighter["large"])
                self.assertIn({"name": "Large", "type": "Trait"}, fighter["specials"])
        self.assertFalse(self.fighters[("drowned-dead", "jolly-boat")]["large"])  # "leave vehicles"

    def test_the_items_rules_stats_and_names(self) -> None:
        swivel = self.items["Swivel Gun"]
        self.assertEqual((swivel["range"], swivel["strength"]), ('36"', "5"))
        self.assertEqual(self.items["Warp Blades"]["strength"], "As user +1")
        self.assertIn("Skaven Body Armour", self.items)
        self.assertNotIn("Body Armour", self.items)
        for name in ("Albion Cloth", "Alcoholic Spirits", "Stiletto Blade"):
            with self.subTest(item=name):
                self.assertTrue(self.items[name]["rules"][0]["text"])
                self.assertNotIn("Rules not written yet", self.items[name]["availabilities"][0]["note"])

    def test_the_miscellaneous_items_sit_under_six_subtypes(self) -> None:
        subtypes = {item["subtype"] for item in self.items.values() if item["type"] == "Miscellaneous"}
        self.assertEqual(
            subtypes,
            {
                "Poisons and Drugs",
                "Ammunition",
                "Consumables",
                "Magic and Relics",
                "Gear and Services",
                "Vehicles and Property",
            },  # fmt: skip
        )

    def test_three_upkeeps_are_in_their_rules(self) -> None:
        personae = {row["name"]: row for row in out("who-can.json")["dramatis_personae"]}
        for name in ("The Foole", "The Headless Horseman", "“Busty” Gwen"):
            with self.subTest(persona=name):
                self.assertEqual((personae[name]["upkeep_fee"]["kind"], personae[name]["upkeep_fee"]["note"]), ("special", SEE_RULES))  # fmt: skip

    def test_the_pestilens_lustria_list_sells_one_censer(self) -> None:
        [template] = [row for row in out("warband-templates.json") if row["slug"] == "skaven-of-clan-pestilens-lustria"]
        censers = [line for rows in template["lists"] for line in rows["lines"] if line["item"]["name"] == "Censer"]
        self.assertEqual([(line["shown_as"], line["cost"]) for line in censers], [("Plague Censer", 100)])
