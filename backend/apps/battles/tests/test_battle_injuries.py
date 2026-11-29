"""Serious injuries applied at finalise (decision 7, BUG-47, BATL-TWEAK-05).

The server's table gives each roll's result and effect. At finalise a unit's last roll, when ticked, is applied if it
is simple (dead, a characteristic -1, a named special) and flagged to apply by hand otherwise; one log per unit. A
named special is a general one, never a warband's, hired sword's or dramatis persona's own rule of the name.
"""

from typing import Any

from apps.battles.services.injuries import describe_roll, injury_special, injury_tables
from apps.core.seeding import IMPORT_OUT, read_json_list
from apps.special.kinds import GENERAL, HIRED_SWORD, WARBAND
from apps.special.models import Special
from apps.warbands.models import HeroSpecial, WarbandLog

from .battle_support import BattleTestCase, draft, unit_result


def roll(rolls: list[int], roll_type: str = "d66", **fields: Any) -> dict[str, Any]:
    return {"roll_type": roll_type, "rolls": rolls, "result_label": "what the page showed", **fields}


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
        self.assertEqual({row["text"] for row in (*tables["d6"], *tables["d100"])}, {""})

    def test_each_result_has_its_effect(self):
        cases: list[tuple[str, list[int], str, dict[str, Any]]] = [
            ("d66", [1, 3], "Dead", {"kind": "dead"}),
            ("d66", [1, 6], "Multiple Injuries", {"kind": "manual"}),
            ("d66", [2, 2], "Leg Wound", {"kind": "stat", "stat": "movement", "change": -1}),
            ("d66", [3, 1], "Blinded in One Eye", {"kind": "stat", "stat": "ballistic_skill", "change": -1}),
            ("d66", [3, 2], "Old Battle Wound", {"kind": "special", "special": "Old Battle Wound"}),
            ("d66", [3, 3], "Nervous Condition", {"kind": "stat", "stat": "initiative", "change": -1}),
            ("d66", [3, 5], "Deep Wound", {"kind": "manual", "misses": {"games": 2, "dice": "D3"}}),
            ("d66", [3, 6], "Robbed", {"kind": "manual"}),
            ("d66", [4, 5], "Full Recovery", {"kind": "none"}),
            ("d66", [6, 3], "Hardened", {"kind": "special", "special": "Hardened"}),
            ("d66", [6, 6], "Survives Against the Odds", {"kind": "manual"}),
            ("d100", [30], "Chest Wound", {"kind": "stat", "stat": "toughness", "change": -1}),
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
            list(HeroSpecial.objects.values_list("hero_id", "special__name")), [(self.heroes[2].id, "Old Battle Wound")]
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
