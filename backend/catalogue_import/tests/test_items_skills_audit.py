"""The items and skills audit of 7 Dec 2026 (docs/audit/2026-12-07-items-skills.md): what the import had missing or
plainly wrong against its sources."""

import re
from typing import Any, ClassVar

from django.test import SimpleTestCase

from catalogue_import.common import load_json
from catalogue_import.sources import OUT
from catalogue_import.tests.review_support import ReviewCase
from catalogue_import.text import Table, item_rule_tables

LINES_OF_CELLS = re.compile(r"^[^\n|]+ \| [^\n]+\n[^\n|]+ \| ", re.M)


class ItemRuleTableTests(SimpleTestCase):
    def test_lines_of_cells_become_a_table_where_they_stood(self) -> None:
        text, tables = item_rule_tables("Roll a D6.\n\nD6 | Effect\n1-3 | Nothing.\n4-6 | Frenzy.", [])
        self.assertEqual(text, "Roll a D6.\n\n{{table:1}}")
        self.assertEqual(tables, [{"columns": ["D6", "Effect"], "rows": [["1-3", "Nothing."], ["4-6", "Frenzy."]]}])

    def test_a_table_the_rule_already_has_keeps_its_number(self) -> None:
        held: Table = {"columns": ["D6", "Misfire"], "rows": [["1", "Boom!"]]}
        text, tables = item_rule_tables("Then:\n\nD6 | Result\n1 | Scrap.", [held])
        self.assertEqual(text, "Then:\n\n{{table:2}}")
        self.assertEqual(tables[0], held)

    def test_prose_is_left_alone(self) -> None:
        self.assertEqual(item_rule_tables("A | in one line only.", []), ("A | in one line only.", []))


class ItemsAuditTests(ReviewCase):
    shared: ClassVar[dict[str, dict[str, Any]]]

    @classmethod
    def setUpClass(cls) -> None:
        super().setUpClass()
        cls.shared = {row["slug"]: row for row in load_json(OUT / "item-rules.json")}

    def test_no_item_rule_keeps_a_table_as_lines_of_text(self) -> None:
        # Skavenbrew's effect table and Experimental Technology's chart were text, so no page drew them as tables
        for item in self.items.values():
            for rule in item["rules"]:
                for key in ("summary", "text"):
                    with self.subTest(item=item["name"], rule=rule.get("name") or rule.get("rule"), part=key):
                        self.assertNotRegex(rule.get(key) or "", LINES_OF_CELLS)
        for slug, rule in self.shared.items():
            with self.subTest(rule=slug):
                self.assertNotRegex(rule["text"], LINES_OF_CELLS)
        drug = next(rule for rule in self.items["Skavenbrew"]["rules"] if rule.get("name") == "Drug")
        self.assertEqual([row[0] for row in drug["tables"][0]["rows"]], ["5-6", "3-4", "1-2"])
        self.assertEqual(len(self.shared["experimental-technology"]["tables"][0]["rows"]), 3)

    def test_a_summary_holds_no_table(self) -> None:
        # the Rat Familiar's summary was his profile table as lines of cells, shown bold over the table itself
        familiar = next(r for r in self.items["Scroll of the Rat Familiar"]["rules"] if r.get("name") == "Rat Familiar")
        self.assertEqual(familiar["summary"], "")
        self.assertEqual(len(familiar["tables"]), 1)

    def test_a_close_combat_weapon_reads_close_combat(self) -> None:
        ranges = {item["range"] for item in self.items.values()}
        self.assertNotIn("Close combat", ranges)
        for name in ("Scourge", "Warp Blades", "Hellblade", "Boar Spear"):
            with self.subTest(item=name):
                self.assertEqual(self.items[name]["range"], "Close Combat")

    def test_a_strength_bonus_reads_as_user(self) -> None:
        for item in self.items.values():
            with self.subTest(item=item["name"]):
                self.assertNotRegex(item["strength"], r"^\+\d")
        self.assertEqual(self.items["Great Scimitar"]["strength"], "As user +2")
        self.assertEqual(self.items["Scourge"]["strength"], "As user")


class SkillsAuditTests(ReviewCase):
    BATTLE_MONKS = ["Lightning Speed", "Leap of Faith", "Human Shield", "Warmonger"]

    def test_the_battle_monks_learn_their_books_special_skills(self) -> None:
        # Border Town Burning's four (its fifth, Energy Focus, is William's to settle), which our table lacked, so the Ninja's Lightning Speed and Leap of Faith were
        # seeded as Lightning Reflexes and Leap, which do other things
        for name in self.BATTLE_MONKS:
            with self.subTest(skill=name):
                self.assertIn(name, self.groups["Battle Monks of Cathay"])
                self.assertTrue(self.skills[name])
        self.assertIn("triple his Movement", self.skills["Lightning Speed"])

    def test_energy_focus_keeps_the_dragon_monks_restriction(self) -> None:
        # William kept it (15 Nov 2026, decisions 19 and 20), so the Battle Monks' own is a question for him
        self.assertTrue(self.skills["Energy Focus"].startswith("Dragon Monks only."))
        self.assertNotIn("Energy Focus", self.groups["Battle Monks of Cathay"])

    def test_a_mutiny_in_marienburg_skill_is_not_mordheims(self) -> None:
        # their own text says (MiM); a name mordheimer lacks was Mordheim's by default
        settings = {row["name"]: row["setting"] for row in load_json(OUT / "setting-assignments.json")["skills"]}
        for name in ("Tunneler", "Tinkerer", "Quick Thinker", "Metallic Body", "Respirator", "Tinker-Rat", "Falconer"):
            with self.subTest(skill=name):
                self.assertEqual(settings[name], "mutiny-in-marienburg")
        # an earlier adopter's setting where one uses it (William, 27 Nov 2026: the earliest adopter)
        self.assertEqual(settings["Heron Strike"], "border-town-burning")
        self.assertEqual(settings["Virtue of the Squire"], "mordheim-1b")
