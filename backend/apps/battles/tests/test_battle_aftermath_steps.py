"""The aftermath applies each step as the player leaves it (William, 18 Nov 2026: "when they are navigated through
via the next button it should lock in and confirm any result on a previous page immediately, as soon as the next
button is clicked on the exploration page that aftermath stage is complete for that player and they shouldn't be
prompted anymore"; services/postbattle/steps.py).

Pressing Next writes that step's results to the warband there and then, once: a second press writes nothing. The
steps go in order, and the third finishes the post-game with its upkeep and missing games (William, 29 Nov 2026);
finishing it at once (what a new battle's start sends) applies whatever is left.
"""

from decimal import Decimal
from typing import Any

from apps.warbands.models import Hero, Hireling, LedgerAction, WarbandItem, WarbandResource, WarbandTrade
from apps.warbands.services import ledger

from .battle_support import BattleTestCase, catalogue_item, draft, unit_result

STEP = "postbattle-step"


class AftermathStepTests(BattleTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.rope = catalogue_item("Rope", 5)
        self.hero = Hero.objects.create(warband=self.warband, name="Ott", unit_type="Captain", is_leader=True)
        self.rat = Hero.objects.create(warband=self.rival, name="Rat", unit_type="Assassin")
        self.h, self.r = f"hero:{self.hero.id}", f"hero:{self.rat.id}"
        self.shards = WarbandResource.objects.create(warband=self.warband, name="Wyrdstone", amount=0, is_default=True)
        self.gold = self.warband.gold
        self.battle_id = self.to_active({self.player: [self.h], self.viewer: [self.r]})
        answer = self.kill(self.player, self.battle_id, self.h, self.r)  # a kill of his own, so it can be double-paid
        self.assertIn(answer.status_code, (200, 201), getattr(answer, "data", None))
        self.finish(self.battle_id, [self.warband])

    # the pages' writes

    def body(self, step: str, *, xp: int = 0, dead: bool = False, **sections: Any) -> dict[str, Any]:
        results = {self.h: unit_result(self.h, xp=xp, dead=dead, name="Ott")}
        return {"step": step, "postbattle_json": draft(results, **sections)}

    def press_next(self, step: str, **fields: Any) -> Any:
        return self.post_as(self.player, self.url(self.battle_id, STEP), self.body(step, **fields))

    def reach(self, step: str) -> None:
        """Press Next on every step before `step`: they unlock in order (William, 29 Nov 2026)."""
        for earlier in ("injuries", "xp", "explore")[: ("injuries", "xp", "explore").index(step)]:
            self.ok(self.press_next(earlier))

    def save(self, **fields: Any) -> Any:
        body = self.body("injuries", **fields)
        return self.post_as(self.player, self.url(self.battle_id, "postbattle"), body)

    def explored(self, gold: int = 20, shards: int = 2) -> dict[str, Any]:
        """The explore step as the page sends it: the dice, the shards they found and the gold and item found."""
        return {
            "exploration": {"dice_values": [1, 2], "resource_id": self.shards.id, "amount_override": shards},
            "finds": {"gold_crowns": gold, "items": [{"item_id": self.rope.id, "name": "Rope", "type": "Misc"}]},
        }

    # reading back

    def taken_out(self) -> int:
        """How many the hero has taken out of action, as his card reads it (his payload's `taken_out`)."""
        sheet = self.ok(self.get_as(self.player, f"/api/warbands/{self.warband.id}/sheet/")).data
        return int(next(hero["taken_out"] for hero in sheet["heroes"] if hero["id"] == self.hero.id))

    def warnings(self, response: Any) -> list[str]:
        return [warning["code"] for warning in self.ok(response).data.get("warnings", [])]

    def aftermath(self) -> dict[str, Any]:
        stored: dict[str, Any] = self.participant(self.battle_id, self.player).postbattle_json["aftermath"]
        return stored

    def stashed(self) -> int:
        rows = WarbandItem.objects.filter(warband=self.warband, item=self.rope)
        return sum(row.quantity for row in rows)

    def rewards(self) -> list[int]:
        rows = WarbandTrade.objects.filter(warband=self.warband, action=LedgerAction.REWARD)
        return list(rows.order_by("id").values_list("price", flat=True))

    # the steps

    def test_next_on_the_injuries_step_applies_it_once_however_often_it_is_pressed(self):
        self.ok(self.press_next("injuries"))

        self.hero.refresh_from_db()
        self.assertEqual((self.taken_out(), self.hero.xp), (1, Decimal(0)))  # his take-down; the XP waits for its step
        self.assertEqual(self.aftermath()["applied"], ["injuries"])

        self.ok(self.press_next("injuries"))  # he came back to the step and left it again

        self.assertEqual(self.taken_out(), 1)  # not counted twice
        self.assertEqual(self.aftermath()["applied"], ["injuries"])

    def test_next_on_the_experience_step_applies_the_xp_once(self):
        self.reach("xp")
        self.ok(self.press_next("xp", xp=3))

        self.hero.refresh_from_db()
        self.assertEqual((self.hero.xp, self.taken_out()), (Decimal(3), 1))

        self.ok(self.press_next("xp", xp=3))

        self.hero.refresh_from_db()
        self.assertEqual(self.hero.xp, Decimal(3))
        self.assertEqual(self.aftermath()["applied"], ["injuries", "xp"])

    def test_the_steps_are_applied_in_order(self):
        # William, 29 Nov 2026: "you cant click experience or navigate there until injuries are done"
        for step, ahead in (("xp", "Injuries"), ("explore", "Injuries")):
            answer = self.press_next(step)
            self.assertEqual((answer.status_code, answer.data), (400, {"detail": f"Finish {ahead} first.", "code": "aftermath_step_order"}))  # fmt: skip
        self.ok(self.press_next("injuries"))
        answer = self.press_next("explore")
        self.assertEqual(answer.data["detail"], "Finish Experience first.")
        self.assertEqual(self.aftermath()["applied"], ["injuries"])

    def test_next_on_the_explore_step_hands_over_the_shards_gold_and_items_once_and_finishes_the_aftermath(self):
        self.reach("explore")
        self.ok(self.press_next("explore", **self.explored()))

        self.shards.refresh_from_db()
        self.warband.refresh_from_db()
        self.assertEqual((self.shards.amount, self.warband.gold), (2, self.gold + 20))
        self.assertEqual(self.rewards(), [20])
        self.assertEqual(self.stashed(), 1)
        after = self.aftermath()
        self.assertEqual(after["applied"], ["injuries", "xp", "explore"])
        self.assertIsNotNone(after["done_at"])  # his aftermath is done: he is not prompted for it again
        self.assertEqual(after["received"], {"shards": 2, "resource": "Wyrdstone", "gold": 20, "items": 1})

        self.ok(self.press_next("explore", **self.explored()))

        self.shards.refresh_from_db()
        self.warband.refresh_from_db()
        self.assertEqual((self.shards.amount, self.warband.gold, self.rewards()), (2, self.gold + 20, [20]))
        self.assertEqual(self.stashed(), 1)

    def test_the_finds_may_be_a_sum_lost_a_signed_ledger_row_below_zero_with_a_warning(self):
        # William, 7 Dec 2026: "we should allow negative gold here"
        self.ok(self.save(**self.explored(gold=-5)))  # the draft keeps it
        self.reach("explore")
        lost = self.gold + 10
        answer = self.press_next("explore", **self.explored(gold=-lost))

        self.warband.refresh_from_db()
        self.assertEqual(self.warband.gold, -10)  # it goes ahead
        row = WarbandTrade.objects.get(warband=self.warband, description="Battle finds")
        self.assertEqual((row.action, row.price), (LedgerAction.ADJUSTMENT, -lost))  # gold out, never a reward
        self.assertEqual(self.rewards(), [])
        self.assertIn("gold_negative", self.warnings(answer))
        self.assertEqual(self.aftermath()["received"]["gold"], -lost)

    def test_a_sum_lost_the_warband_can_spare_warns_of_nothing(self):
        ledger.record(self.warband, LedgerAction.ADJUSTMENT, 50, "Saved up")
        self.reach("explore")
        answer = self.press_next("explore", **self.explored(gold=-5))

        self.warband.refresh_from_db()
        self.assertEqual(self.warband.gold, self.gold + 45)
        self.assertNotIn("gold_negative", self.warnings(answer))

    def test_the_third_step_finishes_his_post_game_with_its_upkeep(self):
        # William, 29 Nov 2026: "Once injuries, experience or explore are all completed you should not be considered
        # in a battle anymore"; camp's Ready went, "upkeep and missing games are applied when the third step is
        # finished"
        ogre = Hireling.objects.create(warband=self.warband, name="Gorg", unit_type="Ogre")
        upkeep = {"pay_upkeep": True, "entries": {f"hireling:{ogre.id}": {"unit_name": "Gorg", "cost": 15}}}
        self.ok(self.press_next("injuries"))
        self.ok(self.press_next("xp", xp=3))
        self.assertEqual(self.participant(self.battle_id, self.player).status, "finished_battle")

        data = self.ok(self.press_next("explore", xp=3, upkeep=upkeep, **self.explored())).data

        mine = self.participant(self.battle_id, self.player)
        self.assertEqual((mine.status, mine.skipped_postbattle), ("confirmed_postbattle", False))
        self.assertIsNotNone(self.aftermath()["done_at"])
        self.assertEqual(data["events"][0]["type"], "participant_confirmed_postbattle")
        self.assertEqual(self.sent()[-1], "participant_confirmed_postbattle")  # everyone sees he is done
        self.warband.refresh_from_db()
        self.assertEqual(self.warband.gold, self.gold + 20 - 15)  # the finds in, the upkeep out
        viewer = self.ok(self.get_as(self.player, self.url(self.battle_id, "state"))).data["viewer"]
        self.assertFalse(viewer["unfinished"])

    def test_camp_still_saves_its_record_once_he_is_done(self):
        for step in ("injuries", "xp"):
            self.ok(self.press_next(step))
        self.ok(self.press_next("explore", **self.explored()))
        camp = {"veterans": {"dice": [3, 4], "spent": 2}, "sold": [{"name": "Wyrdstone", "quantity": 1, "gold": 35}]}

        self.ok(self.save(camp=camp, xp=9))

        stored = self.participant(self.battle_id, self.player).postbattle_json
        self.assertEqual(stored["camp"], camp)
        self.assertEqual(stored["unit_results"][self.h]["xp_earned"], 0)  # the rest stands as it was applied

    def test_an_advance_logs_as_it_locks_in_once_and_undo_marks_it(self):
        # William, 29 Nov 2026: "Aftermath logs on death rolls, level ups etc should be recorded as they are clicked"
        self.reach("xp")
        strength_before = self.hero.strength

        def with_advances(*advances: dict[str, Any]) -> dict[str, Any]:
            body = self.body("xp", xp=2)
            body["postbattle_json"]["unit_results"][self.h]["advances"] = list(advances)
            return body

        def lines() -> list[tuple[str, bool]]:
            rows = self.warband.logs.filter(feature="advance").order_by("id")
            return [(row.payload["advance"]["id"], row.undone_at is not None) for row in rows]

        pending = {"id": "Pending", "label": "Needs a D6", "at": 2, "rolls": [5, 1]}
        strength = {**pending, "id": "S", "label": "+1 Strength", "rolls": [5, 1, 2]}
        save = self.url(self.battle_id, "postbattle")
        self.ok(self.post_as(self.player, save, with_advances(pending)))
        self.assertEqual(lines(), [])  # waiting on its D6: not locked in yet
        self.ok(self.post_as(self.player, save, with_advances(strength)))
        self.assertEqual(lines(), [("S", False)])
        self.ok(self.post_as(self.player, save, with_advances()))  # Undo
        self.assertEqual(lines(), [("S", True)])
        self.ok(self.post_as(self.player, save, with_advances(strength)))  # rolled again: a line of its own
        self.ok(self.post_as(self.player, self.url(self.battle_id, STEP), with_advances(strength)))

        self.assertEqual(lines(), [("S", True), ("S", False)])  # Next logged it no second time
        self.hero.refresh_from_db()
        self.assertEqual(self.hero.strength, strength_before + 1)  # and the stat waited for Next

    def test_an_unknown_step_is_refused(self):
        answer = self.press_next("camp")

        self.assertEqual(answer.status_code, 400, answer.data)
        self.assertEqual(answer.data["code"], "unknown_step")

    # what may be changed afterwards

    def test_the_finds_and_dice_stand_once_his_post_game_is_done(self):
        self.reach("explore")
        self.ok(self.press_next("explore", **self.explored()))
        sections = self.explored(gold=90)
        sections["exploration"]["dice_values"] = [4, 4]

        self.ok(self.save(**sections))  # only camp's record saves now
        self.ok(self.press_next("explore", **sections))

        stored = self.participant(self.battle_id, self.player).postbattle_json
        self.assertEqual((stored["finds"]["gold_crowns"], stored["exploration"]["dice_values"]), (20, [1, 2]))
        self.warband.refresh_from_db()
        self.assertEqual((self.warband.gold, self.rewards()), (self.gold + 20, [20]))

    def test_an_applied_step_is_view_only_and_says_where_to_change_it(self):
        # William, 29 Nov 2026: "Aftermath 3 tabs should be uneditable after clicking next"
        self.ok(self.press_next("injuries"))
        answer = self.save(dead=True)
        self.assertEqual((answer.status_code, answer.data["code"]), (400, "aftermath_locked"))
        self.assertEqual(answer.data["detail"], "Your injuries are locked in. Change a unit on their card.")

        self.ok(self.press_next("xp", xp=3))
        answer = self.save(xp=5)
        self.assertEqual(answer.data["detail"], "Your experience is locked in. Change a unit on their card.")
        self.assertEqual(self.press_next("xp", xp=5).status_code, 400)  # nor through Next again
        self.hero.refresh_from_db()
        stored = self.participant(self.battle_id, self.player).postbattle_json["unit_results"][self.h]
        self.assertEqual((self.hero.xp, self.hero.dead, stored["xp_earned"], stored["dead"]), (Decimal(3), False, 3, False))  # fmt: skip
        self.ok(self.save(xp=3))  # the same draft saves

    # finishing at once

    def test_ready_applies_only_what_is_left_of_the_aftermath_and_charges_the_upkeep(self):
        for step, fields in (("injuries", {}), ("xp", {"xp": 3}), ("explore", {"xp": 3, **self.explored()})):
            self.ok(self.press_next(step, **fields))

        answer = self.finalize(self.player, self.battle_id, draft({self.h: unit_result(self.h, xp=3, name="Ott")}))

        self.ok(answer)
        self.hero.refresh_from_db()
        self.warband.refresh_from_db()
        self.assertEqual((self.hero.xp, self.taken_out()), (Decimal(3), 1))  # nothing applied twice
        self.assertEqual((self.warband.gold, self.rewards()), (self.gold + 20, [20]))
        self.assertEqual(self.participant(self.battle_id, self.player).status, "confirmed_postbattle")
        self.assertEqual(self.aftermath()["applied"], ["injuries", "xp", "explore"])

    def test_ready_still_applies_the_whole_aftermath_for_a_player_who_pressed_no_next(self):
        answer = self.finalize(
            self.player,
            self.battle_id,
            draft({self.h: unit_result(self.h, xp=3, name="Ott")}, **self.explored()),
        )

        self.ok(answer)
        self.hero.refresh_from_db()
        self.shards.refresh_from_db()
        self.warband.refresh_from_db()
        self.assertEqual((self.hero.xp, self.taken_out()), (Decimal(3), 1))
        self.assertEqual((self.shards.amount, self.warband.gold), (2, self.gold + 20))
        self.assertEqual(self.aftermath()["applied"], ["injuries", "xp", "explore"])

    def test_skipping_the_aftermath_keeps_what_was_already_applied(self):
        self.reach("xp")
        self.ok(self.press_next("xp", xp=3))

        self.ok(self.post_as(self.player, self.url(self.battle_id, "skip-postbattle")))

        self.hero.refresh_from_db()
        participant = self.participant(self.battle_id, self.player)
        self.assertEqual(self.hero.xp, Decimal(3))  # his experience stays: it is in the warband
        self.assertEqual(participant.postbattle_json["unit_results"][self.h]["xp_earned"], 3)  # and its record
        self.assertEqual(participant.status, "confirmed_postbattle")
