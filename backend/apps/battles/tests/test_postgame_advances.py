"""The post-game (next step 3): advances rolled in the Aftermath are taken at finalise, the lad's got talent promoted
with them, and the draft keeps the camp's record and the upkeep ticks."""

from django.test import SimpleTestCase

from apps.battles.validation.postbattle import normalize_postbattle
from apps.warbands.tests.roster_support import HENCHMEN, HERO, RosterTestCase, make_unit


def advance(advance_id: str, at: int, *rolls: int) -> dict:
    return {"id": advance_id, "label": advance_id, "at": at, "rolls": list(rolls)}


class AftermathAdvanceTests(RosterTestCase):
    def test_a_heros_advances_are_taken_on_the_level_ups_the_battle_awarded(self):
        hero = make_unit(HERO, self.warband, strength=3)  # default table: 2, 4, ...
        key = f"hero:{hero.id}"

        answer = self.play_battle({key: 4}, {key: {"advances": [advance("S", 2, 3, 3, 2), advance("Skill", 4, 1, 2)]}})

        hero.refresh_from_db()
        self.assertEqual((hero.strength, hero.level_up), (4, 0))
        self.assertEqual((hero.pending_skills, hero.skills.count()), (1, 0))  # picked later, from the card
        self.assertNotIn("advance_skipped", [warning["code"] for warning in answer.get("warnings", [])])
        # the log writes its dice in capitals (William, 7 Nov 2026: "capitalise")
        rolls = self.warband.logs.filter(feature="advance").order_by("id").values_list("payload", flat=True)
        dice = [(payload["roll1"]["dice"], payload.get("roll2", {}).get("dice")) for payload in rolls]
        self.assertEqual(dice, [("2D6", "D6"), ("2D6", None)])
        # his card lists what he took, and nothing of the dice (William, 29 Nov 2026)
        sheet = self.client.get(f"/api/warbands/{self.warband.id}/sheet/").json()
        self.assertEqual(sheet["heroes"][0]["advances"], ["+1 Strength", "New skill"])

    def test_a_group_takes_its_advance_once_and_a_talent_nobody_picked_waits_for_its_card(self):
        marksmen = make_unit(HENCHMEN, self.warband, weapon_skill=3, members=("Alpha", "Beta"))
        talent = make_unit(HENCHMEN, self.warband, members=("Gamma",))
        keys = [f"henchman:{member.id}" for member in marksmen.henchmen.order_by("id")]
        talent_key = f"henchman:{talent.henchmen.get().id}"
        extra = {key: {"advances": [advance("WS", 2, 3, 4)]} for key in keys}

        answer = self.play_battle(
            {**dict.fromkeys(keys, 2), talent_key: 2}, {**extra, talent_key: {"advances": [advance("LGT", 2, 6, 6)]}}
        )

        marksmen.refresh_from_db()
        talent.refresh_from_db()
        self.assertEqual((marksmen.weapon_skill, marksmen.level_up), (4, 0))
        self.assertEqual(talent.level_up, 1)
        messages = [warning["message"] for warning in answer["warnings"]]
        self.assertTrue(any("lad's got talent wasn't taken" in message for message in messages), messages)

    def test_the_lads_got_talent_is_promoted_in_the_aftermath(self):
        # William, 29 Nov 2026, option a: resolved in the Experience tab, through the card's own promotion
        make_unit(HERO, self.warband, available_skills=["Combat"])
        lads = make_unit(HENCHMEN, self.warband, name="Lads", members=("Gamma", "Delta"))
        gamma, delta = lads.henchmen.order_by("id")
        promote = {"henchman_id": gamma.id, "skill_lists": ["Combat"]}
        talented = {**advance("LGT", 2, 6, 6), "promote": promote}
        results = {f"henchman:{member.id}": {"advances": [talented]} for member in (gamma, delta)}

        self.play_battle({f"henchman:{gamma.id}": 2, f"henchman:{delta.id}": 2}, results)

        hero = self.warband.heroes.get(name="Gamma")
        self.assertEqual((hero.level_up, hero.available_skills), (1, ["Combat"]))  # his advance waits on his card
        lads.refresh_from_db()
        self.assertEqual(lads.level_up, 1)  # the rest of the group rolls again, on its card
        self.assertEqual([entry["code"] for entry in lads.level_up_history], ["LGT"])  # his card's "Lad's got talent"
        gamma.refresh_from_db()
        self.assertIsNotNone(gamma.dismissed_at)
        # one line for the promotion, not the roll, a recruit and the group's advance (William, 1 Dec 2026)
        lines = [
            (log.feature, log.payload.get("message"))
            for log in self.warband.logs.exclude(feature="battle").order_by("id")
            if log.feature in ("advance", "personnel")
        ]
        self.assertEqual(lines, [("advance", "Gamma of Lads has got talent and joins the heroes.")])

    def test_an_advance_still_waiting_on_its_d6_is_left_on_the_card(self):
        """The Aftermath doesn't roll a hero's follow-up D6 for him (William, 18 Nov 2026), so an advance can
        reach finalise unresolved: nothing is spent and the level-up stays on his card."""
        hero = make_unit(HERO, self.warband, strength=3)
        key = f"hero:{hero.id}"

        answer = self.play_battle({key: 2}, {key: {"advances": [advance("Pending", 2, 5, 1)]}})

        hero.refresh_from_db()
        self.assertEqual((hero.strength, hero.level_up), (3, 1))
        self.assertIn("advance_skipped", [warning["code"] for warning in answer["warnings"]])

    def test_an_advance_without_a_level_up_is_skipped_with_a_warning(self):
        hero = make_unit(HERO, self.warband, toughness=3)
        key = f"hero:{hero.id}"

        answer = self.play_battle({key: 1}, {key: {"advances": [advance("T", 2, 4, 5, 6)]}})

        hero.refresh_from_db()
        self.assertEqual(hero.toughness, 3)
        self.assertIn("advance_skipped", [warning["code"] for warning in answer["warnings"]])


class PostgameDraftTests(SimpleTestCase):
    def test_the_draft_keeps_advances_upkeep_ticks_and_the_camp_record(self):
        draft = normalize_postbattle(
            {
                "upkeep": {"entries": {"hireling:4": {"unit_name": "Grunhilde", "cost": 15, "paid": True}}},
                "unit_results": {"hero:1": {"unit_name": "Aldric", "advances": [advance("Skill", 24, 5, 5)]}},
                "camp": {
                    "veterans": {"dice": [4, 5], "spent": 6},
                    "sold": [{"name": "Wyrdstone", "quantity": 3, "gold": 75}],
                    "recruited": [{"group": "The Dock Rats", "count": 2, "xp": 3}],
                },
            }
        )

        self.assertTrue(draft["upkeep"]["entries"]["hireling:4"]["paid"])
        self.assertEqual(draft["unit_results"]["hero:1"]["advances"], [advance("Skill", 24, 5, 5)])
        self.assertEqual(draft["camp"]["veterans"], {"dice": [4, 5], "spent": 6})
        self.assertEqual(draft["camp"]["recruited"], [{"group": "The Dock Rats", "count": 2, "xp": 3}])
        self.assertNotIn("camp", normalize_postbattle({"unit_results": {}}))
        # a hero's 2D6 whose follow-up D6 isn't rolled yet keeps its two dice
        waiting = normalize_postbattle({"unit_results": {"hero:1": {"advances": [advance("Pending", 2, 5, 1)]}}})
        self.assertEqual(waiting["unit_results"]["hero:1"]["advances"], [advance("Pending", 2, 5, 1)])

    def test_a_veterans_roll_is_two_dice_and_an_advance_names_a_known_one(self):
        with self.assertRaisesMessage(ValueError, "two dice"):
            normalize_postbattle({"camp": {"veterans": {"dice": [4]}}})
        with self.assertRaisesMessage(ValueError, "advance id is invalid"):
            normalize_postbattle({"unit_results": {"hero:1": {"advances": [advance("Fly", 2)]}}})
