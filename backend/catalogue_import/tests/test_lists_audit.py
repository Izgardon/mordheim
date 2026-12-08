"""The warband lists, hirelings and bestiary audit of 7 Dec 2026 (docs/audit/2026-12-07-lists-hirelings.md): what it
put right against the sources, in the import and in the seed data."""

import json
from typing import Any

from django.test import SimpleTestCase

from catalogue_import.personae import _rule_text
from catalogue_import.sources import BACKEND, OUT
from catalogue_import.template_fighters import FighterLog, other_profiles, profile

HIRELINGS = BACKEND / "apps" / "hirelings" / "data"
BESTIARY = BACKEND / "apps" / "bestiary" / "data"


def load(path: Any) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def by_name(rows: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    return {row["name"]: row for row in rows}


class MechanismTests(SimpleTestCase):
    def test_a_written_dice_stat_is_upper_case(self) -> None:
        fighter = {"name": "Cave Squig", "statblock": {"m": "2d6", "ws": 4, "a": "d3", "ld": "-"}}

        stats = profile("night-goblins-web", fighter, FighterLog())

        self.assertEqual((stats["movement"], stats["attacks"], stats["leadership"]), ("2D6", "D3", "-"))

    def test_a_fighters_later_profiles_become_a_rule_of_his_own(self) -> None:
        fighter = {
            "name": "Plague Cart",
            "statblock": [
                {"title": "Cart", "t": 8, "w": 4},
                {"title": "Wheel ", "m": "-", "t": 6, "w": 1},
                {"title": "Guardian", "ws": 3, "s": 3, "a": 1},
            ],
        }

        rule = other_profiles(fighter, "Warband - Carnival of Chaos")

        self.assertEqual(rule and rule["name"], "Plague Cart profiles")
        self.assertEqual(
            rule and rule["description"],
            "Wheel: M -, WS -, BS -, S -, T 6, W 1, I -, A -, Ld -.\n"
            "Guardian: M -, WS 3, BS -, S 3, T -, W -, I -, A 1, Ld -.",
        )
        self.assertIsNone(other_profiles({"name": "Rat", "statblock": [{"m": 6}]}, "Warband - Skaven"))

    def test_a_doubled_word_in_a_persona_rule_is_put_right(self) -> None:
        self.assertEqual(
            _rule_text("The staff can dispel a single enemy spell spell per turn on a roll of 4+."),
            "The staff can dispel a single enemy spell per turn on a roll of 4+.",
        )


class CommittedDataTests(SimpleTestCase):
    def test_templates_keep_every_profile_and_write_dice_alike(self) -> None:
        templates = {row["slug"]: row for row in load(OUT / "warband-templates.json")}
        cart = by_name(templates["carnival-of-chaos"]["fighters"])["Plague Cart"]
        rules = by_name(cart["specials"])
        self.assertIn("Horse: M 8,", rules["Plague Cart profiles"]["description"])
        squig = by_name(templates["night-goblins-web"]["fighters"])["Cave Squig"]
        self.assertEqual(squig["stats"]["movement"], "2D6")

    def test_hired_swords_hold_what_their_sources_print(self) -> None:
        hired = by_name(load(HIRELINGS / "hired-swords.json"))
        # stats as the book writes them (mordheimer's hired swords)
        self.assertEqual(hired["Chaos Centaur"]["attacks"], "1(2)")
        self.assertEqual(hired["Cursed Hillman"]["toughness"], "3*")
        self.assertEqual(hired["Imperial Tactician"]["movement"], "4(3)")
        # a rule and profiles the seed data had left out
        warpfire = by_name(hired["Clan Skryre Rat Ogre"]["specials"])["Warpfire Thrower"]
        self.assertIn('Jet of Flame: Draw a line 6" long and 2" wide.', warpfire["description"])
        lycanthrope = by_name(hired["Cursed Hillman"]["specials"])["Lycanthrope"]
        self.assertIn("Wolf form: M 7, WS 4, BS 0, S 4, T 4, W 2, I 5, A 2(3), Ld 6.", lycanthrope["description"])
        self.assertIn("Hound: M 5*, WS 4,", hired["Halfling Knight"]["description"])
        self.assertIn("Wolf: M 6, WS 4,", hired["Wolf Priest of Ulric"]["description"])
        # skill lists their sources name
        skills = {name: row["hired_sword"]["available_skill_types"] for name, row in hired.items()}
        self.assertIn("Dwarf Rangers", skills["Dwarf Pathfinder"])
        self.assertIn("Sisters of Sigmar", skills["Sister of Sigmar"])
        self.assertIn("Academic", skills["Bog Hunter"])
        self.assertIn("Academic", skills["Maiden Guide"])

    def test_personae_and_beasts_keep_their_written_stats(self) -> None:
        personae = by_name(load(OUT / "dramatis-personae.json"))
        self.assertEqual(personae["Eeza Ugezod, Orc Warlord"]["attacks"], "3(4)")
        beasts = by_name(load(BESTIARY / "bestiary.json"))
        self.assertEqual(beasts["Giant Spider"]["strength"], "3(4)")
