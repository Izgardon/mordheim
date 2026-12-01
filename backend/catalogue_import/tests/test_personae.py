import json

from django.test import SimpleTestCase

from catalogue_import.personae import Catalogue, build_personae, listed_skills, persona_row
from catalogue_import.sources import OUT

CATALOGUE = Catalogue(["Sword", "Throwing Knife", "Elven Cloak"], ["Dodge", "Sprint", "Strongman"])
AENUR = {
    "name": "Aenur, the sword of twilight",
    "cost": 150,
    "upkeep": "n/a",
    "rating": 100,
    "race": "elf",
    "grade": "core",
    "permissiontext": "Any warband except Skaven may hire Aenur.",
    "flavour": "A swordsman.<br /><br />Tall.",
    "statblock": {"m": 5, "ws": 8, "bs": 4, "s": 4, "t": 3, "w": 2, "i": 7, "a": 3, "ld": 8},
    "equipment": "Aenur wears an <Tooltip>Elven Cloak</Tooltip>, <Tooltip>Swords</Tooltip> and <Tooltip>Ithilmar</Tooltip>.",
    "skills": "Aenur has: <Tooltip>Dodge</Tooltip> and <Tooltip>Sprint</Tooltip>.",
    "specialRules": [{"rulename": "Wanderer", "ruleFull": "He only ever stays with a warband for the battle."}],
}


class PersonaRowTests(SimpleTestCase):
    def test_a_persona_becomes_a_seed_row_with_its_profile_rules_kit_and_terms(self) -> None:
        row = persona_row(AENUR, CATALOGUE)

        self.assertEqual((row["name"], row["movement"], row["weapon_skill"], row["caster"]), ("Aenur, the sword of twilight", 5, 8, "No"))  # fmt: skip
        self.assertEqual(row["skills"], ["Dodge", "Sprint"])
        self.assertEqual(row["equipment"], [{"item": "Elven Cloak", "quantity": 1}, {"item": "Sword", "quantity": 1}])
        self.assertTrue(row["description"].endswith("Also carries: Ithilmar."))  # what the book lacks stays as text
        self.assertEqual(row["specials"][0]["name"], "Wanderer")
        terms = row["dramatis_persona"]
        self.assertEqual((terms["hire_fee"]["kind"], terms["hire_fee"]["gold"], terms["race"], terms["stays"]), ("gold", 150, "Elf", "one_battle"))  # fmt: skip
        self.assertEqual(terms["upkeep_fee"]["kind"], "none")  # "n/a": no upkeep
        self.assertEqual(terms["unique_to"], "Any warband except Skaven may hire Aenur.")

    def test_a_kit_name_william_settles_links_our_item(self) -> None:
        # William's answer for a kit name that is ours under another word (overrides.json "persona_item_names"):
        # Heinrich 'Altdorf' Schmidt's Whip is our Steel Whip, since no Khemri page prints a whip of its own
        catalogue = Catalogue(["Sword", "Steel Whip"], [], {"Whip": "Steel Whip"})
        row = persona_row({**AENUR, "equipment": "He carries a <Tooltip>Whip</Tooltip>."}, catalogue)

        self.assertEqual(row["equipment"], [{"item": "Steel Whip", "quantity": 1}])
        self.assertNotIn("Also carries", row["description"])
        with self.assertRaises(ValueError):
            Catalogue(["Sword"], [], {"Whip": "Steel Whip"})  # a name of no item of ours stops the build

    def test_a_pair_takes_its_first_fighters_profile_and_a_caster_his_spells(self) -> None:
        pair = {
            "name": "Ulli & Marquand",
            "fighters": [
                {"name": "Marquand", "flavour": "A fop.", "statblock": {"m": 4, "ws": 5}, "skills": "<Tooltip>Dodge</Tooltip>"},
                {"name": "Ulli", "flavour": "A brute.", "statblock": {"m": 4, "ws": 4}},
            ],
            "spells": "He knows all six <a href='x'>Prayers of Sigmar</a>.",
        }  # fmt: skip

        row = persona_row(pair, CATALOGUE)

        self.assertEqual((row["weapon_skill"], row["skills"], row["caster"]), (5, ["Dodge"], "Priest"))
        self.assertIn("Ulli: A brute.", row["description"])
        self.assertEqual(row["specials"][-1], {"name": "Spells", "description": "He knows all six Prayers of Sigmar."})

    def test_one_whose_rule_is_named_wizard_or_priest_casts_as_one(self) -> None:
        # the Dark Emissary's and the Truthsayer's pages list no spells, but their rule is named Wizard ("knows four
        # randomly determined spells of the Lore of Darkness"): typed no caster, a hire of theirs lost the Wizard
        wizard = {**AENUR, "specialRules": [{"rulename": "Wizard", "ruleFull": "He knows four spells."}]}
        priest = {**AENUR, "specialRules": [{"rulename": "Priest", "ruleFull": "He knows two prayers."}]}

        self.assertEqual([persona_row(row, CATALOGUE)["caster"] for row in (wizard, priest, AENUR)], ["Wizard", "Priest", "No"])  # fmt: skip

    def test_a_rule_written_as_a_spell_says_its_difficulty_once_and_drops_its_flavour(self) -> None:
        # the spells audit (27 Nov 2026, L1): the Crow Master's Decay of Ages read "Difficulty: 9" and kept the
        # site's italics around its flavour
        decay = {
            "rulename": "Decay of Ages",
            "ruleFull": "Difficulty: 9<br /><br />*He gestures.*<br /><br />A warrior must test.",
        }
        row = persona_row({**AENUR, "specialRules": [decay]}, CATALOGUE)

        self.assertEqual(row["specials"][0]["description"], "Difficulty 9. A warrior must test.")

    def test_a_plain_skill_list_is_read_after_its_colon_and_prose_left_out(self) -> None:
        text = "He has the following skills: Horse Archer, Pistolier, and Strongman. (and yes, he may)"

        self.assertEqual(listed_skills("He has: Horse Archer, Pistolier, and Strongman."), ["Horse Archer", "Pistolier", "Strongman"])  # fmt: skip
        self.assertEqual(listed_skills(text.split(".")[0] + "."), ["Horse Archer", "Pistolier", "Strongman"])

    def test_a_stat_the_book_writes_as_dice_or_a_dash_is_kept_as_written(self) -> None:
        # the data check (30 Nov 2026): Belandysh's D6s and D3 were read as 0, Penthesilea's "5*" lost its star
        profile = {"m": "-", "ws": "D6", "bs": 4, "s": 4, "t": 3, "w": 2, "i": "5*", "a": "D3", "ld": 8}
        written = {**AENUR, "statblock": profile}

        row = persona_row(written, CATALOGUE)

        stats = (row["movement"], row["weapon_skill"], row["attacks"], row["initiative"], row["strength"])
        self.assertEqual(stats, ("-", "D6", "D3", "5*", 4))

    def test_a_second_profile_goes_in_his_description_for_the_player_to_add(self) -> None:
        # William, 1 Dec 2026: "just add to description with a line saying they will need to add it"
        rider = {"title": "Horseman", "m": "-", "ws": 4, "bs": 5, "s": 4, "t": 4, "w": 2, "i": 6, "a": 2, "ld": 8}
        steed = {"title": "Steed", "m": 8, "ws": 2, "bs": 0, "s": 3, "t": 4, "w": 2, "i": 2, "a": 1, "ld": 5}

        row = persona_row({**AENUR, "statblock": [rider, steed]}, CATALOGUE)

        self.assertEqual((row["movement"], row["weapon_skill"]), ("-", 4))
        self.assertIn("Steed: M 8, WS 2, BS 0, S 3, T 4, W 2, I 2, A 1, Ld 5.", row["description"])
        self.assertIn("You need to add Steed's profile yourself", row["description"])

    def test_rows_are_sorted_by_name(self) -> None:
        rows = build_personae([{**AENUR, "name": "Zed"}, AENUR], CATALOGUE)

        self.assertEqual([row["name"] for row in rows], ["Aenur, the sword of twilight", "Zed"])


class CommittedPersonaeTests(SimpleTestCase):
    def test_heinrichs_whip_links_an_item_of_ours(self) -> None:
        # he is the one persona whose kit named a Whip; it linked the Fen Guard's stub by name until that stub
        # merged into our Steel Whip, and it must link an item rather than fall into his description
        rows = {row["name"]: row for row in json.loads((OUT / "dramatis-personae.json").read_text(encoding="utf-8"))}
        heinrich = rows["Heinrich 'Altdorf' Schmidt"]
        self.assertIn({"item": "Steel Whip", "quantity": 1}, heinrich["equipment"])
        self.assertNotIn("Also carries", heinrich["description"])

    def test_the_dark_emissary_and_the_truthsayer_are_wizards(self) -> None:
        rows = {row["name"]: row for row in json.loads((OUT / "dramatis-personae.json").read_text(encoding="utf-8"))}
        self.assertEqual([rows[name]["caster"] for name in ("Dark Emissary", "Truthsayer")], ["Wizard", "Wizard"])

    def test_nibbles_causes_fear(self) -> None:
        # William, 27 Nov 2026, of his Horrible Scars, which the Annual names among his skills with no rule: "Just
        # give them fear", the shared Fear his seeder links
        rows = {row["name"]: row for row in json.loads((OUT / "dramatis-personae.json").read_text(encoding="utf-8"))}
        nibbles = rows["Nibbles, the Grand Sneak/Stab of Bitter Stink"]
        names = [special if isinstance(special, str) else special["name"] for special in nibbles["specials"]]
        self.assertIn("Fear", names)
        self.assertNotIn("Horrible Scars", names)
