"""A battle left in postbattle with its winner already decided, as the rules before 29 Nov 2026 left it: its results
confirmed, waiting for every aftermath. Now a decided winner ends the battle (William, 29 Nov 2026: "the battle should
really end when every player has left the battle and a winner has been decided"), so such a battle is ended the first
time anything settles it: a list read, a write to it, or the player's finishing his aftermath. No backfill.
"""

from datetime import timedelta
from typing import Any

from django.utils import timezone

from apps.battles.models import Battle, BattleParticipant

from .battle_support import BattleTestCase, draft


class DecidedPostbattleTests(BattleTestCase):
    def left_by_the_old_rules(self) -> int:
        """Results confirmed, the player done, the viewer still in his aftermath, the battle still in postbattle."""
        battle_id = self.to_results_pending()
        self.ok(self.finalize(self.player, battle_id, draft({})))
        Battle.objects.filter(id=battle_id).update(
            status=Battle.STATUS_POSTBATTLE, results_pending=False, winner_warband_ids_json=[self.warband.id]
        )
        return battle_id

    def assert_ended_once(self, battle_id: int) -> None:
        self.assertEqual(self.battle(battle_id).status, Battle.STATUS_ENDED)
        self.assertEqual(self.event_types(battle_id).count("battle_ended"), 1)
        self.assertEqual((self.record(self.warband), self.record(self.rival)), ((1, None), (None, 1)))

    def test_his_finishing_his_aftermath_ends_it(self):
        battle_id = self.left_by_the_old_rules()

        self.ok(self.finalize(self.viewer, battle_id, draft({})))

        self.assert_ended_once(battle_id)
        self.assertEqual(self.statuses(battle_id), ["confirmed_postbattle", "confirmed_postbattle"])

    def test_his_aftermath_step_after_the_end_still_works(self):
        battle_id = self.left_by_the_old_rules()

        self.ok(self.post_as(self.viewer, self.url(battle_id, "postbattle-step"), {"step": "injuries", "postbattle_json": draft({})}))  # fmt: skip

        self.assert_ended_once(battle_id)  # settled first, then his step applied
        self.assertEqual(self.participant(battle_id, self.viewer).status, BattleParticipant.STATUS_FINISHED_BATTLE)

    def test_a_read_of_the_open_battles_ends_it(self):
        battle_id = self.left_by_the_old_rules()

        rows: list[dict[str, Any]] = list(self.ok(self.get_as(self.viewer, f"{self.battles_url()}?open=1")).data)

        self.assert_ended_once(battle_id)
        mine = next(row for row in rows if row["battle"]["id"] == battle_id)
        self.assertEqual((mine["battle"]["status"], mine["viewer"]["page"]), ("ended", "postbattle"))

    def test_the_managers_tools_end_it_once(self):
        for action in ("finish", "close-postbattle"):
            with self.subTest(action=action):
                battle_id = self.left_by_the_old_rules()
                self.ok(self.post_as(self.campaign_owner, self.url(battle_id, action), {"winners": [self.warband.id]}))
                self.assertEqual(self.battle(battle_id).status, Battle.STATUS_ENDED)
                self.assertEqual(self.event_types(battle_id).count("battle_ended"), 1)
                self.ok(self.finalize(self.viewer, battle_id, draft({})))  # free the players for the next round

    def test_settings_active_battles_ends_it(self):
        battle_id = self.left_by_the_old_rules()

        rows = self.ok(self.get_as(self.campaign_owner, f"/api/campaigns/{self.campaign.id}/active-battles/")).data

        self.assertNotIn(battle_id, [row["battle"]["id"] for row in rows])
        self.assert_ended_once(battle_id)

    def test_past_its_deadline_it_ends_once(self):
        battle_id = self.left_by_the_old_rules()
        Battle.objects.filter(id=battle_id).update(closes_at=timezone.now() - timedelta(minutes=1))

        self.ok(self.get_as(self.viewer, f"{self.battles_url()}?open=1"))
        self.ok(self.get_as(self.campaign_owner, f"/api/campaigns/{self.campaign.id}/active-battles/"))

        self.assert_ended_once(battle_id)
        self.assertEqual(self.participant(battle_id, self.viewer).status, BattleParticipant.STATUS_FINISHED_BATTLE)
