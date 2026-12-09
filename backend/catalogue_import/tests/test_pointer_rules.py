"""Rules whose text only points elsewhere or names a skill he has (pointer_rules.py; William, 7 Nov 2026, of the
Gunnery School of Nuln's Senior Gunnery Officer's Hunter, "See Shooting Skills.": "it should just say the rule there!",
and asked whether he should start with the skill itself, as one he'd learned: "yes please do that"): a pointer to a
skill becomes the skill he starts with and the rule goes, William's answers give the skills a rule states (a rule that
says more keeping its text), a choice stays a rule, a pointer to another fighter's entry takes that fighter's rule of
the name, and a text that says more, or points to a list of choices, is left alone."""

import json
from typing import Any

from django.test import SimpleTestCase

from catalogue_import.pointer_rules import check_answers, render_pointers, resolve_pointers
from catalogue_import.sources import OUT

SKILLS = [
    {"name": "Hunter", "description": "He may fire each turn with a handgun or Hochland long rifle."},
    {"name": "Strongman", "description": "He may use a double-handed weapon without striking last."},
    {"name": "Arms master", "description": "He ignores every weapon's difficult to use rules."},
    {"name": "Sabre Trainer", "description": "A Sabretusk Cub near him that rolls a 1 may move towards a model."},
    {"name": "Ride [Animal]", "description": "He may ride the specified animal."},
    {"name": "Dodge", "description": "He avoids a missile hit on a 5+."},
]
NOT_ORCS = "Each Goblin Warrior or Cave Squig taken out of action only counts as half a model."


def rule(name: str, text: str, owner: str = "Warband - Orc Mob") -> dict[str, str]:
    return {"name": name, "type": owner, "description": text}


def fighter(name: str, plural: str, *specials: dict[str, str]) -> dict[str, Any]:
    return {"name": name, "plural": plural, "specials": list(specials), "skills": []}


def rules_of(one: dict[str, Any]) -> dict[str, str]:
    return {special["name"]: special.get("description", "") for special in one["specials"]}


class PointerTests(SimpleTestCase):
    def test_a_pointer_to_a_skill_is_the_skill_he_starts_with_and_an_entry_pointer_takes_the_rule(self):
        mob: dict[str, Any] = {
            "name": "Orc Mob",
            "fighters": [
                fighter("Goblin Warrior", "Goblin Warriors", rule("Not Orcs", NOT_ORCS)),
                fighter(
                    "Cave Squig",
                    "Cave Squigs",
                    rule("Not Orcs (Cave Squig)", "See Goblin Warriors entry for rules."),
                    rule("Hunter", "See Shooting Skills."),
                    rule("Arms Master", "See Pit Fighter Skill section."),
                    rule("Mutations", "See the Mutations list for costs."),
                    rule("Animosity", "Subject to Animosity (see Special Rules for details)."),
                    rule("Sniper", "See Shooting Skills."),
                ),
            ],
        }
        max_the_mad: dict[str, Any] = {
            "name": "Max",
            "skills": [],
            "specials": [{"name": "Strongman", "description": "As the skill of the same name."}],
        }

        log = resolve_pointers([mob], [max_the_mad], SKILLS)

        squig = mob["fighters"][1]
        texts = rules_of(squig)
        self.assertEqual(squig["skills"], ["Hunter", "Arms master"])  # ours, whatever its case
        self.assertEqual(texts["Not Orcs"], NOT_ORCS)  # the Goblin Warriors' rule, one row with theirs
        self.assertEqual(
            list(texts),
            ["Not Orcs", "Mutations", "Animosity", "Sniper"],  # the pointers to skills gone
        )
        self.assertEqual(texts["Mutations"], "See the Mutations list for costs.")  # a list of choices
        self.assertTrue(texts["Animosity"].startswith("Subject to Animosity"))  # says more than the pointer
        self.assertEqual(texts["Sniper"], "See Shooting Skills.")  # no skill of the name: left, and reported
        self.assertEqual((max_the_mad["skills"], max_the_mad["specials"]), (["Strongman"], []))
        self.assertEqual(log.unresolved, [("Orc Mob: Cave Squig", "Sniper", "See Shooting Skills.")])
        report = render_pointers(log)
        self.assertIn("- Max: Strongman, starts with Strongman.", report)
        self.assertIn(
            "- Orc Mob: Cave Squig: Not Orcs (Cave Squig), from the Goblin Warriors entry's Not Orcs.", report
        )

    def test_williams_answers_give_the_skills_a_rule_states_and_a_choice_stays_a_rule(self):
        hunters: dict[str, Any] = {
            "name": "Ogre Hunting Party",
            "fighters": [
                fighter(
                    "Ogre Hunter",
                    "Ogre Hunters",
                    rule("Sabre Trainer", "The Ogre Hunter has the Sabre Trainer skill: when a Sabretusk Cub ..."),
                ),
                fighter(
                    "Trapper",
                    "Trappers",
                    rule("Veteran Tracker", "When hired, a Trapper takes one of these special skills: Infiltration"),
                ),
            ],
        }
        moulder: dict[str, Any] = {
            "name": "Skaven of Clan Moulder",
            "fighters": [
                fighter("Packmaster", "Packmasters", rule("Master Handler", "He starts with the Ride Wolf Rat skill.")),
            ],
        }
        ippan: dict[str, Any] = {
            "name": "Grand Master Ippan Shu",
            "skills": ["Step Aside"],
            "specials": [{"name": "Parry Missiles", "description": "Note that Ippan Shu also has the Dodge skill."}],
        }

        log = resolve_pointers([hunters, moulder], [ippan], SKILLS)

        ogre, trapper = hunters["fighters"]
        # his rule only says the skill again, so it goes (William, 27 Nov 2026: "drop the rule, keep the skill")
        self.assertEqual((ogre["skills"], ogre["specials"]), (["Sabre Trainer"], []))
        self.assertEqual((trapper["skills"], list(rules_of(trapper))), ([], ["Veteran Tracker"]))  # his choice
        packmaster = moulder["fighters"][0]
        self.assertEqual((packmaster["skills"], list(rules_of(packmaster))), (["Ride [Animal]"], ["Master Handler"]))
        self.assertEqual((ippan["skills"], len(ippan["specials"])), (["Step Aside", "Dodge"], 1))
        report = render_pointers(log)
        self.assertIn("- Ogre Hunting Party: Ogre Hunter: Sabre Trainer, starts with Sabre Trainer.", report)
        self.assertIn(
            "- Skaven of Clan Moulder: Packmaster: Master Handler, keeps the rule and starts with Ride [Animal].",
            report,
        )

    def test_an_answer_naming_a_fighter_or_rule_the_build_lacks_stops_it(self):
        renamed: dict[str, Any] = {"name": "Ogre Hunting Party", "fighters": [fighter("Ogre Hunter", "Ogre Hunters")]}
        with self.assertRaisesRegex(ValueError, "Ogre Hunting Party: Ogre Hunter has no rule Sabre Trainer"):
            resolve_pointers([renamed], [], SKILLS)
        with self.assertRaisesRegex(ValueError, "names fighters the build lacks: .*Ogre Hunting Party: Ogre Hunter"):
            check_answers([], [])

    def test_a_rule_that_starts_him_with_a_spell_is_the_spell(self):
        # William, 26 Nov 2026, of the Black Dwarfs' Sorcerer: a Wizard who starts with the Sacrificial Ritual
        wizard, priest = {"name": "Wizard", "type": "Caster"}, {"name": "Priest", "type": "Caster"}
        black: dict[str, Any] = {"name": "Black Dwarfs", "fighters": [fighter("Sorcerer", "Sorcerers", wizard, priest)]}
        log = resolve_pointers([black], [], SKILLS)
        sorcerer = black["fighters"][0]
        self.assertEqual(sorcerer["specials"], [wizard])
        self.assertEqual(sorcerer["spells"], [{"lore": "Rituals of Hashut", "name": "Sacrificial Ritual"}])
        self.assertIn("- Black Dwarfs: Sorcerer: Priest, starts with Sacrificial Ritual.", render_pointers(log))
        renamed: dict[str, Any] = {"name": "Black Dwarfs", "fighters": [fighter("Sorcerer", "Sorcerers", wizard)]}
        with self.assertRaisesRegex(ValueError, "Black Dwarfs: Sorcerer: no rule Priest"):
            resolve_pointers([renamed], [], SKILLS)

    def test_williams_answers_say_how_many_spells_one_picks_at_hire(self):
        mage = fighter("Arch-Mage", "Arch-Mages")
        altdorf: dict[str, Any] = {"name": "Altdorf Expeditionary Party", "fighters": [mage, fighter("Hunter", "")]}
        emissary: dict[str, Any] = {"name": "Dark Emissary", "specials": []}
        resolve_pointers([altdorf], [emissary], SKILLS)
        self.assertEqual((mage["spell_picks"], "spell_picks" in altdorf["fighters"][1]), (2, False))
        self.assertEqual(emissary["spell_picks"], 4)

    def test_a_persona_who_knows_a_whole_lore_starts_with_its_spells_and_the_rule_goes(self):
        # William, 27 Nov 2026, of Nicodemus, Gaz Er Unga Og, Bertha and the Crow Master ("know all six"): "YES"
        knows = {"name": "Spells", "description": "Bertha knows all six Prayers of Sigmar."}
        bertha: dict[str, Any] = {"name": "Bertha Bestraufrung, High Matriarch of the Sisterhood", "specials": [knows]}
        resolve_pointers([], [bertha], SKILLS)
        self.assertEqual(bertha["specials"], [])
        self.assertEqual([spell["lore"] for spell in bertha["spells"]], ["Prayers of Sigmar"] * 6)
        self.assertEqual(bertha["spells"][0]["name"], "The Hammer of Sigmar")  # the book's table, in its order
        self.assertNotIn("spell_picks", bertha)  # what he knows leaves nothing to pick
        renamed: dict[str, Any] = {"name": "Grey Seer Neekit", "specials": [{**knows, "name": "Magic"}]}
        with self.assertRaisesRegex(ValueError, "Grey Seer Neekit has no rule Magic of the Horned Rat"):
            resolve_pointers([], [renamed], SKILLS)

    def test_williams_answer_makes_a_persona_who_knows_spells_a_caster(self):
        # William, 27 Nov 2026, of Khar-mel ("knows D3 spells chosen from the Elemental Magic list"): "They are a
        # caster", so a hire of hers picks the usual one; her rule keeps its text
        magic = {"name": "Elemental Magic", "description": "Khar-mel knows D3 spells."}
        djinn: dict[str, Any] = {"name": "Khar-mel the Djinn", "caster": "No", "specials": [magic]}
        resolve_pointers([], [djinn], SKILLS)
        self.assertEqual((djinn["caster"], djinn["specials"], "spell_picks" in djinn), ("Wizard", [magic], False))

    def test_a_persona_who_knows_whole_lores_but_says_more_keeps_his_rule_and_casts(self):
        # William, 27 Nov 2026, of Abdul Alhazred: "Just give him the elemental and necromancy lists"; which spell he
        # remembers each Shooting phase stays his rule
        master = {"name": "Master Wizard", "description": "He must roll to see which spell he remembers."}
        abdul: dict[str, Any] = {"name": "Abdul Alhazred, the Mad Sorcerer", "caster": "No", "specials": [master]}
        resolve_pointers([], [abdul], SKILLS)
        lores = [spell["lore"] for spell in abdul["spells"]]
        self.assertEqual(lores, ["Arabian Elemental Magic"] * 6 + ["Necromancy"] * 6)
        self.assertEqual((abdul["specials"], abdul["caster"], "spell_picks" in abdul), ([master], "Wizard", False))


class CommittedPointerTests(SimpleTestCase):
    """The committed output (test_build checks it is up to date)."""

    def setUp(self) -> None:
        templates = json.loads((OUT / "warband-templates.json").read_text(encoding="utf-8"))
        self.fighters = {(template["name"], one["name"]): one for template in templates for one in template["fighters"]}
        self.personae = {
            row["name"]: row for row in json.loads((OUT / "dramatis-personae.json").read_text(encoding="utf-8"))
        }

    def test_the_gunnery_officer_starts_with_hunter_and_no_pointer_is_left(self):
        officer = self.fighters[("Gunnery School of Nuln", "Senior Gunnery Officer")]
        self.assertEqual(officer["skills"], ["Hunter"])
        self.assertNotIn("Hunter", rules_of(officer))
        pit = [one for (template, _name), one in self.fighters.items() if template.startswith("Pit Fighters")]
        self.assertEqual(len([one for one in pit if "Pit Fighter" in one["skills"]]), 12)  # all but the Initiate
        self.assertFalse([one for one in pit if "Pit Fighter" in rules_of(one)])
        self.assertIn("Arms Master", self.fighters[("Pit Fighters (old)", "Pit Fighter")]["skills"])
        orc, goblin = self.fighters[("Orc Mob", "Cave Squig")], self.fighters[("Orc Mob", "Goblin Warrior")]
        self.assertEqual(rules_of(orc)["Not Orcs"], rules_of(goblin)["Not Orcs"])
        pointers = [
            (key, special["name"])
            for key, one in self.fighters.items()
            for special in one["specials"]
            if str(special.get("description") or "").strip().casefold().startswith("see ")
            and len(special["description"]) < 60
        ]
        self.assertEqual(pointers, [])

    def test_the_sweep_gives_the_skills_rules_state_and_leaves_a_choice(self):
        hunter = self.fighters[("Ogre Hunting Party", "Ogre Hunter")]
        trapper = self.fighters[("Ogre Hunting Party", "Trapper")]  # "takes one of these special skills": his choice
        self.assertEqual((hunter["skills"], "Sabre Trainer" in rules_of(hunter)), (["Sabre Trainer"], False))
        self.assertEqual((trapper["skills"], "Veteran Tracker" in rules_of(trapper)), ([], True))
        ape = self.fighters[("The Cursed Cavalcade", "Fighting Ape")]
        self.assertEqual(ape["skills"], ["Scale Sheer Surfaces", "Acrobat", "Dodge"])
        self.assertIn("Agile (Fighting Ape)", rules_of(ape))  # its diving charge stays
        self.assertEqual(
            self.fighters[("Imperial Outriders", "Groom")]["skills"], ["Ride [Animal]", "[Animal] Handler"]
        )

    def test_maximilian_starts_with_strongman(self):
        maximilian = self.personae["Maximilian the Mad"]
        self.assertIn("Strongman", maximilian["skills"])
        self.assertNotIn("Strongman", [special["name"] for special in maximilian["specials"]])
        ippan = self.personae["Grand Master Ippan Shu"]
        self.assertIn("Dodge", ippan["skills"])
        self.assertIn("Parry Missiles", [special["name"] for special in ippan["specials"]])

    def test_the_black_dwarfs_sorcerer_is_a_wizard_who_starts_with_the_sacrificial_ritual(self):
        sorcerer = self.fighters[("Black Dwarfs", "Sorcerer")]
        self.assertEqual(sorcerer["caster"], "Wizard")
        self.assertEqual([(rule["name"], rule["type"]) for rule in sorcerer["specials"][1:]], [("Wizard", "Caster")])
        self.assertEqual(sorcerer["spells"], [{"lore": "Rituals of Hashut", "name": "Sacrificial Ritual"}])
        self.assertEqual([lore["name"] for lore in sorcerer["spell_types"]], ["Rituals of Hashut"])

    def test_the_arch_mage_and_the_personae_who_know_several_spells_pick_that_many(self):
        picked = {key: one["spell_picks"] for key, one in self.fighters.items() if one.get("spell_picks") is not None}
        two = [
            ("Adventurers", "Wizard"),
            ("Albion Barbarians", "Shaman"),
            ("Altdorf Expeditionary Party", "Arch-Mage"),
            ("Channel Rats", "Petru"),
            ("Fen Guard", "Branchwych"),
            ("Lords of the Marsh", "Draich"),
            ("Mages", "Arch Mage"),
            ("Mages", "Warlock"),
            ("Sorcerous Society", "Magus"),
            ("The Restless Dead", "Liche"),
        ]  # their caster rules, theirs now, say they start with two spells (William, 27 Nov 2026)
        none = ("Skaven of Clan Skryre (Athel Loren)", "Warlock Apprentice")  # "begins with no spells" (the audit's M3)
        self.assertEqual(picked, {**dict.fromkeys(two, 2), none: 0})
        picks = {name: row.get("spell_picks") for name, row in self.personae.items() if row.get("spell_picks")}
        self.assertEqual(picks, {"Dark Emissary": 4, "Trancas Quendalmanliye": 2, "Truthsayer": 3})

    def test_the_personae_who_know_a_whole_lore_start_with_it(self):
        lores = {
            "Nicodemus, the Cursed Pilgrim": "Lesser Magic",
            "Gaz Er Unga Og": "Barbarian Shaman Magic",
            "Bertha Bestraufrung, High Matriarch of the Sisterhood": "Prayers of Sigmar",
            "The Crow Master": "Necromancy",  # the book's six, as "all of the Necromancy spells" were then
            "Grey Seer Neekit": "Magic of the Horned Rat",  # "as well as his own", which he keeps
        }
        abdul = self.personae["Abdul Alhazred, the Mad Sorcerer"]
        self.assertEqual({spell["lore"] for spell in abdul["spells"]}, {"Arabian Elemental Magic", "Necromancy"})
        self.assertEqual((len(abdul["spells"]), abdul["caster"]), (12, "Wizard"))
        self.assertIn("Master Wizard", [special["name"] for special in abdul["specials"]])
        known = {name: {spell["lore"] for spell in self.personae[name]["spells"] if "lore" in spell} for name in lores}
        self.assertEqual(known, {name: {lore} for name, lore in lores.items()})
        counts = {name: sum("lore" in spell for spell in self.personae[name]["spells"]) for name in lores}
        self.assertEqual(set(counts.values()), {6})
        self.assertEqual(len(self.personae["Grey Seer Neekit"]["spells"]), 12)
        rules = {special["name"] for name in lores for special in self.personae[name]["specials"]}
        self.assertFalse(rules & {"Spells", "Barbarian Shaman", "Magic of the Horned Rat"})

    def test_every_persona_who_casts_names_the_lores_he_casts_from(self):
        lores = {name: row.get("spell_types") for name, row in self.personae.items() if row["caster"] != "No"}
        self.assertEqual(
            lores,
            {
                "Abdul Alhazred, the Mad Sorcerer": ["Arabian Elemental Magic", "Necromancy"],
                "Bertha Bestraufrung, High Matriarch of the Sisterhood": ["Prayers of Sigmar"],
                "Dark Emissary": ["Lore of Darkness"],
                "Gaz Er Unga Og": ["Barbarian Shaman Magic"],
                "Grey Seer Neekit": ["Magic of the Horned Rat"],
                "Khar-mel the Djinn": ["Arabian Elemental Magic"],  # "the Elemental Magic list" (William, 27 Nov 2026)
                "Nicodemus, the Cursed Pilgrim": ["Lesser Magic"],
                "Slave Master Haggard, the Stone Daemon of Suidock": ["Necromancy", "Rituals of Hashut"],
                "The Crow Master": ["Necromancy"],
                "The Grandmother": ["Lesser Magic", "Charms and Hexes"],
                "Trancas Quendalmanliye": ["Lesser Magic"],
                "Truthsayer": ["Lore of Light"],
            },
        )

    def test_khar_mel_is_a_wizard(self):
        self.assertEqual(self.personae["Khar-mel the Djinn"]["caster"], "Wizard")
