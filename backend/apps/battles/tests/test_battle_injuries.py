"""Serious injuries applied at finalise (decision 7, BUG-47, BATL-TWEAK-05).

The server's table gives each roll's result and effect. At finalise a unit's last roll, when ticked, is applied if it
is simple (dead, a characteristic -1, a named special) and flagged to apply by hand otherwise; one log per unit. A
named special is a general one, never a warband's, hired sword's or dramatis persona's own rule of the name.
"""

from typing import Any

from apps.battles.services.injuries import describe_roll, injury_special, injury_tables
from apps.core.seeding import IMPORT_OUT, read_json_list
from apps.items.models import Item
from apps.special.kinds import GENERAL, HIRED_SWORD, WARBAND
from apps.special.models import Special
from apps.warbands.models import HeroSpecial, WarbandLog

from .battle_support import BattleTestCase, draft, unit_result


def roll(rolls: list[int], roll_type: str = "d66", **fields: Any) -> dict[str, Any]:
    return {"roll_type": roll_type, "rolls": rolls, "result_label": "what the page showed", **fields}


def lost(stat: str) -> dict[str, Any]:
    return {"kind": "stat", "stat": stat, "change": -1}


MADNESS_ROLL = {
    "dice": "D6",
    "results": [{"low": 1, "high": 3, "special": "Stupidity"}, {"low": 4, "high": 6, "special": "Frenzy"}],
}


class InjuryTableTests(BattleTestCase):
    def test_the_d66_table_is_the_books(self):
        # it was the old postbattle page's shuffle: 16-21 Full Recovery, 41-55 Sold to the Pits, 66 Multiple Injuries
        book = read_json_list(IMPORT_OUT / "serious-injuries.json")
        self.assertEqual(
            [(row["low"], row["high"], row["label"].casefold()) for row in injury_tables()["d66"]],
            [(row["low"], row["high"], row["name"].casefold()) for row in book],
        )

    def test_each_d66_result_carries_the_books_line(self):
        book = read_json_list(IMPORT_OUT / "serious-injuries.json")
        tables = injury_tables()
        self.assertEqual([row["text"] for row in tables["d66"]], [row["text"] for row in book])
        self.assertTrue(all(row["text"] for row in tables["d66"]))  # Robbed and Madness too, not only those with a rule
        self.assertEqual({row["text"] for row in tables["d6"]}, {""})

    def test_the_d100_table_is_williams(self):
        # William, 1 Dec 2026: his sheet's table, his names and words; 23 stays Smashed Leg where it overlaps
        source = read_json_list(IMPORT_OUT / "serious-injuries-d100.json")
        self.assertEqual(
            [(row["low"], row["high"], row["label"], row["text"]) for row in injury_tables()["d100"]],
            [(row["low"], row["high"], row["name"], row["text"]) for row in source],
        )
        self.assertEqual(
            source[2:4],
            [
                {"low": 21, "high": 23, "name": "Smashed Leg", "text": "The hero suffers -1 Movement."},
                {"low": 24, "high": 24, "name": "Arm Wound", "text": source[3]["text"]},
            ],
        )

    def test_each_result_has_its_effect(self):
        cases: list[tuple[str, list[int], str, dict[str, Any]]] = [
            ("d66", [1, 3], "Dead", {"kind": "dead"}),
            ("d66", [1, 6], "Multiple Injuries", {"kind": "manual"}),
            ("d66", [2, 2], "Leg Wound", {**lost("movement"), "special": "Leg Wound"}),
            ("d66", [2, 4], "Madness", {"kind": "madness", "follow_up": MADNESS_ROLL}),
            ("d66", [3, 1], "Blinded in One Eye", {**lost("ballistic_skill"), "special": "Blinded in One Eye"}),
            ("d66", [3, 2], "Old Battle Wound", {"kind": "special", "special": "Old Battle Wound"}),
            ("d66", [3, 3], "Nervous Condition", {**lost("initiative"), "special": "Nervous Condition"}),
            ("d66", [3, 4], "Hand Injury", {**lost("weapon_skill"), "special": "Hand Injury"}),
            ("d66", [3, 5], "Deep Wound", {"kind": "manual", "misses": {"games": 2, "dice": "D3"}}),
            ("d66", [3, 6], "Robbed", {"kind": "robbed"}),
            ("d66", [4, 5], "Full Recovery", {"kind": "none"}),
            ("d66", [6, 3], "Hardened", {"kind": "special", "special": "Hardened"}),
            ("d66", [6, 6], "Survives Against the Odds", {"kind": "xp", "xp": 1}),
            ("d100", [30], "Chest Wound", {**lost("toughness"), "special": "Chest Wound"}),
            ("d100", [25], "Madness", {"kind": "madness", "follow_up": MADNESS_ROLL}),
            ("d100", [76], "Robbed", {"kind": "robbed"}),
            ("d100", [96], "Survives Against the Odds", {"kind": "xp", "xp": 1}),
            ("d100", [98], "Really Survives Against the Odds", {"kind": "xp", "xp": 2}),
            ("d100", [22], "Smashed Leg", {**lost("movement"), "special": "Smashed Leg"}),
            ("d100", [23], "Smashed Leg", {**lost("movement"), "special": "Smashed Leg"}),
            ("d100", [24], "Arm Wound", {"kind": "manual", "misses": {"games": 1}}),
            ("d100", [27], "Smashed Leg", {"kind": "manual", "misses": {"games": 1}}),
            ("d100", [33], "Big City Shakes", {**lost("leadership"), "special": "Big City Shakes"}),
            ("d100", [36], "Blind in One Eye", {**lost("ballistic_skill"), "special": "Blind in One Eye"}),
            ("d100", [7], "Dead", {"kind": "dead"}),
            ("d6", [2], "Dead", {"kind": "dead"}),
            ("d6", [5], "Survives", {"kind": "none"}),
        ]
        for roll_type, rolls, label, effect in cases:
            with self.subTest(roll_type=roll_type, rolls=rolls):
                described = describe_roll(roll_type, rolls)
                self.assertEqual((described["result_label"], described["effect"]), (label, effect))
                self.assertEqual(described["dead_suggestion"], effect["kind"] == "dead")


class InjuryFinaliseTests(BattleTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.heroes = [
            self.warband.heroes.create(name=name, unit_type="Champion", initiative=3)
            for name in ("Ana", "Bea", "Cy", "Di")
        ]
        self.group = self.warband.henchmen_groups.create(name="Sisters", unit_type="Sister")
        self.sister = self.group.henchmen.create(name="Eve")
        self.keys = [f"hero:{hero.id}" for hero in self.heroes] + [f"henchman:{self.sister.id}"]
        self.rat = f"hero:{self.rival.heroes.create(name='Rat', unit_type='Assassin').id}"

    def test_ticked_simple_results_are_applied_and_complex_ones_flagged(self):
        battle_id = self.to_postbattle({self.player: self.keys, self.viewer: [self.rat]})
        ana, bea, cy, di = self.keys[:4]
        rolls = {
            ana: [roll([1, 2])],  # dead
            bea: [roll([1, 1]), roll([3, 3])],  # re-rolled into Nervous Condition: initiative -1
            cy: [roll([3, 2])],  # Old Battle Wound: a special
            di: [roll([6, 4], apply=False)],  # Horrible Scars, unticked
            self.keys[4]: [roll([1], roll_type="d6")],  # a henchman's 1: dead
        }
        results = {key: unit_result(key, rolls=rolls.get(key), name=key) for key in self.keys}

        saved = self.ok(
            self.post_as(self.player, self.url(battle_id, "postbattle"), {"postbattle_json": draft(results)})
        )
        stored = saved.data["participants"][0]["postbattle_json"]["unit_results"][bea]["serious_injury_rolls"][-1]
        self.assertEqual((stored["result_label"], stored["apply"]), ("Nervous Condition", True))  # the server's label
        self.ok(self.finalize(self.player, battle_id, draft(results)))

        for unit in (*self.heroes, self.sister):
            unit.refresh_from_db()
        self.assertEqual([hero.dead for hero in self.heroes], [True, False, False, False])
        self.assertEqual([hero.initiative for hero in self.heroes], [3, 2, 3, 3])
        self.assertTrue(self.sister.dead)
        wound = Special.objects.get(name="Old Battle Wound")
        self.assertEqual((wound.campaign_id, wound.type), (self.campaign.id, "Injury"))
        self.assertEqual(
            sorted(HeroSpecial.objects.values_list("hero_id", "special__name")),
            [(self.heroes[1].id, "Nervous Condition"), (self.heroes[2].id, "Old Battle Wound")],
        )

        rows = WarbandLog.objects.filter(entry_type="serious_injury").order_by("id")  # a roll each, the last last
        logs = {log.payload["unit_name"]: log.payload for log in rows}
        self.assertEqual(sorted(logs), sorted(self.keys))
        self.assertEqual((logs[bea]["rerolls"], logs[bea]["applied"]), ([[1, 1]], True))
        self.assertEqual((logs[di]["applied"], logs[di]["apply_by_hand"]), (False, False))

    def test_a_catalogue_special_is_used_when_there_is_one(self):
        scars = Special.objects.create(name="Horrible Scars", type="Injury")
        ana = self.keys[0]
        battle_id = self.to_postbattle({self.player: [ana], self.viewer: [self.rat]})

        self.ok(self.finalize(self.player, battle_id, draft({ana: unit_result(ana, rolls=[roll([6, 4])])})))

        self.assertEqual(list(HeroSpecial.objects.values_list("special_id", flat=True)), [scars.id])
        self.assertEqual(Special.objects.filter(name="Horrible Scars").count(), 1)

    def test_an_injury_grants_the_general_special_never_a_warbands_or_hired_swords_own(self):
        # a hero who rolled Hardened got the Hochland Bandits' rule: the first book special of the name
        Special.objects.create(name="Hardened", type="Warband - Hochland Bandits", owner_kind=WARBAND)
        Special.objects.create(name="Hardened", type="Hired Sword - Old Prospector", owner_kind=HIRED_SWORD)
        hardened = Special.objects.create(name="Hardened", type="Injury")
        ana = self.keys[0]
        battle_id = self.to_postbattle({self.player: [ana], self.viewer: [self.rat]})

        self.ok(self.finalize(self.player, battle_id, draft({ana: unit_result(ana, rolls=[roll([6, 2])])})))

        self.assertEqual(list(HeroSpecial.objects.values_list("special_id", flat=True)), [hardened.id])


class InjurySpecialTests(BattleTestCase):
    def test_the_campaigns_version_of_the_general_special_comes_first(self):
        Special.objects.create(name="Hardened", type="Warband - Hochland Bandits", owner_kind=WARBAND)
        book = Special.objects.create(name="Hardened", type="Injury")
        self.assertEqual(injury_special("Hardened", self.campaign.id), book)
        version = Special.objects.create(campaign=self.campaign, name="Inured", type="Injury", replaces=book)
        self.assertEqual(injury_special("Hardened", self.campaign.id), version)

    def test_with_only_a_warbands_own_rule_of_the_name_the_campaign_gets_its_own(self):
        bandits = Special.objects.create(name="Hardened", type="Warband - Hochland Bandits", owner_kind=WARBAND)
        own = injury_special("Hardened", self.campaign.id)
        self.assertNotEqual(own.id, bandits.id)
        self.assertEqual((own.campaign_id, own.type, own.owner_kind), (self.campaign.id, "Injury", GENERAL))
        self.assertEqual(injury_special("Hardened", self.campaign.id), own)


class AutomatedInjuryTests(BattleTestCase):
    """William, 1 Dec 2026: "Also the characteristic loss ones should also give a special" and, of Survives Against
    the Odds, Madness and Robbed, "Yeah let's automate those"."""

    def setUp(self) -> None:
        super().setUp()
        self.hero = self.warband.heroes.create(name="Ana", unit_type="Champion", initiative=3, xp=4)
        self.key = f"hero:{self.hero.id}"
        self.rat = f"hero:{self.rival.heroes.create(name='Rat', unit_type='Assassin').id}"

    def _finalise(self, *rolls: dict[str, Any]) -> None:
        battle_id = self.to_postbattle({self.player: [self.key], self.viewer: [self.rat]})
        result = unit_result(self.key, rolls=list(rolls), name="Ana")
        self.ok(self.finalize(self.player, battle_id, draft({self.key: result})))
        self.hero.refresh_from_db()

    def _specials(self) -> list[str]:
        return sorted(HeroSpecial.objects.filter(hero=self.hero).values_list("special__name", flat=True))

    def test_a_lost_characteristic_gives_its_injury_too_and_a_repeat_lowers_it_again_with_one_special(self):
        self._finalise(roll([3, 3]))  # Nervous Condition
        self.assertEqual((self.hero.initiative, self._specials()), (2, ["Nervous Condition"]))
        special = Special.objects.get(name="Nervous Condition")
        self.assertEqual((special.type, special.category, special.kind), ("Injury", "injury", "bane"))

        self._finalise(roll([3, 3]))  # again: the stat goes down again, the special is held once
        self.assertEqual((self.hero.initiative, self._specials()), (1, ["Nervous Condition"]))

    def test_survives_against_the_odds_gives_one_experience(self):
        self._finalise(roll([6, 6]))
        self.assertEqual(self.hero.xp, 5)

    def test_madness_gives_the_special_its_d6_names(self):
        Special.objects.create(name="Stupidity", type="Psychology", owner_kind=GENERAL)
        frenzy = Special.objects.create(name="Frenzy", type="Psychology", owner_kind=GENERAL)

        self._finalise(roll([2, 4], madness={"rolls": [5]}))

        self.assertEqual(list(HeroSpecial.objects.values_list("special_id", flat=True)), [frenzy.id])
        log = WarbandLog.objects.get(entry_type="serious_injury").payload
        self.assertEqual((log["applied"], log["apply_by_hand"], log["madness"]["special"]), (True, False, "Frenzy"))

    def test_madness_without_its_d6_is_left_to_the_player(self):
        self._finalise(roll([2, 4]))
        self.assertEqual(self._specials(), [])
        log = WarbandLog.objects.get(entry_type="serious_injury").payload
        self.assertEqual((log["applied"], log["apply_by_hand"]), (False, True))

    def test_robbed_takes_everything_he_carries_and_says_so(self):
        sword, helmet = (Item.objects.create(name=name, type="Misc") for name in ("Rusty Blade", "Tin Helmet"))
        for item in (sword, sword, helmet):
            self.hero.hero_items.create(item=item)

        self._finalise(roll([3, 6]))

        self.assertEqual(self.hero.hero_items.count(), 0)
        log = WarbandLog.objects.get(feature="items", entry_type="robbed").payload
        self.assertEqual(log["message"], "Ana was robbed: lost Rusty Blade, Rusty Blade and Tin Helmet.")
