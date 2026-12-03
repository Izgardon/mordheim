"""Settings > Active Battles for a battle manager (BATL-NEW-03): each battle's idle time and the tools that apply to
it, `actions`: End a stuck fight with its results (`finish/`), confirm or change a postbattle's results (`results/`),
Close postbattle, and Cancel before postbattle while nobody has applied his postbattle. The manager needn't be in it.

Results already confirmed are the campaign's owner's and admins' to change, here and nowhere else (William,
18 Nov 2026: "lets make it changeable in the battle section of settings for owner and admin, nowhere else")."""

from typing import Any

from apps.warbands.models import Warband

from .battle_support import BattleTestCase, draft, open_battles_allowed

NO_TOOLS = {"end": False, "confirm_results": False, "close_postbattle": False, "cancel": False}


class OwnerToolTests(BattleTestCase):
    def listing(self) -> dict[int, dict[str, Any]]:
        rows = self.ok(self.get_as(self.campaign_owner, f"/api/campaigns/{self.campaign.id}/active-battles/")).data
        return {row["battle"]["id"]: row for row in rows}

    def test_each_battle_says_which_tools_apply_and_how_long_it_has_been_idle(self):
        for user, name in ((self.manager, "Crows"), (self.admin, "Owls"), (self.campaign_owner, "Kites")):
            Warband.objects.create(campaign=self.campaign, user=user, name=name)
        # one battle at a time: a fight clears its players' pre-battles, so others fill those (and one creator makes
        # them all, as he no longer could)
        with open_battles_allowed():
            inviting = self.create_battle([self.admin], creator=self.manager)
            prebattle = self.create_battle([self.campaign_owner], creator=self.manager)
            self.ok(self.post_as(self.campaign_owner, self.url(prebattle, "join")))
            postbattle, active = self.to_results_pending(), self.to_active()

        listing = self.listing()

        self.assertEqual(listing[inviting]["actions"], {**NO_TOOLS, "cancel": True})
        self.assertEqual(listing[prebattle]["actions"], {**NO_TOOLS, "cancel": True})
        self.assertEqual(listing[active]["actions"], {**NO_TOOLS, "end": True, "cancel": True})
        self.assertEqual(listing[postbattle]["actions"], {**NO_TOOLS, "confirm_results": True, "close_postbattle": True})  # fmt: skip
        self.assertEqual(
            listing[active]["battle"]["last_activity_at"], self.battle(active).last_activity_at.isoformat()
        )

    def test_a_manager_ends_a_stuck_fight_then_closes_its_postbattle(self):
        battle_id = self.to_active()
        self.ok(self.finish_mine(self.player, battle_id, "won"))
        self.ok(self.finalize(self.player, battle_id, draft({})))  # the viewer never finishes
        self.assertEqual(self.listing()[battle_id]["actions"], {**NO_TOOLS, "end": True})  # applied: no cancel

        body = {"winners": [self.warband.id], "losers": [self.rival.id]}
        data = self.ok(self.post_as(self.campaign_owner, self.url(battle_id, "finish"), body)).data

        # the winner is decided and nobody fights, so the battle ends; the viewer's aftermath is still his to do
        self.assertEqual((data["battle"]["status"], data["battle"]["results_pending"]), ("ended", False))
        self.assertEqual(self.statuses(battle_id), ["confirmed_postbattle", "finished_battle"])
        self.assertNotIn(battle_id, self.listing())
        self.assertEqual((self.record(self.warband), self.record(self.rival)), ((1, None), (None, 1)))


class ConfirmedResultsTests(BattleTestCase):
    """Confirmed results end the battle (William, 29 Nov 2026: "the battle should really end when every player has left
    the battle and a winner has been decided"), so they stand: nobody changes them, the owner neither."""

    def results(self, user: Any, battle_id: int, winners: list[int]) -> Any:
        return self.post_as(user, self.url(battle_id, "results"), {"winners": winners})

    def test_nobody_changes_results_that_ended_the_battle(self):
        battle_id = self.to_postbattle()  # finish/ by the campaign owner: the results come with it
        for user in (self.player, self.admin, self.campaign_owner):
            with self.subTest(user=user.username):
                answer = self.results(user, battle_id, [self.rival.id])
                self.assertEqual((answer.status_code, answer.data["code"]), (400, "battle_status_changed"))
        self.assertEqual(self.battle(battle_id).winner_warband_ids_json, [self.warband.id])
        rows = self.ok(self.get_as(self.campaign_owner, f"/api/campaigns/{self.campaign.id}/active-battles/")).data
        self.assertNotIn(battle_id, [row["battle"]["id"] for row in rows])
