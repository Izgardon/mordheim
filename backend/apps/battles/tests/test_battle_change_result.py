"""Changing an ended battle's result from Settings > Battles (William, 29 Nov 2026: "Yes in settings page changing a
result would be helpful"): the campaign's owner and admins only; the wins and losses, the logs and the pivotal moments
follow, the old result line stays, and what an aftermath already applied stays silently (William, 29 Nov 2026: "dont
need experience already applied message")."""

from typing import Any
from unittest import mock

from django.utils import timezone

from apps.campaigns.models import (
    Campaign,
    CampaignMembership,
    CampaignMembershipPermission,
    CampaignPermission,
    PivotalMoment,
)
from apps.warbands.models import Hero, WarbandLog

from ..models import Battle, BattleEvent, BattleParticipant
from .battle_support import BattleTestCase, draft, unit_result


class ChangeResultTests(BattleTestCase):
    def change(self, user: Any, battle_id: int, winners: list[int]) -> Any:
        return self.post_as(user, self.url(battle_id, "change-result"), {"winners": winners})

    def lines(self, warband: Any, entry_type: str) -> list[dict[str, Any]]:
        logs = WarbandLog.objects.filter(warband=warband, feature="battle", entry_type=entry_type).order_by("id")
        return list(logs.values_list("payload", flat=True))

    def moments(self, battle_id: int) -> set[tuple[int, str]]:
        return set(PivotalMoment.objects.filter(battle_id=battle_id).values_list("warband_id", "kind"))

    def test_the_owner_changes_the_winner_and_the_record_follows(self):
        abbot = Hero.objects.create(warband=self.warband, name="Abbot", unit_type="Leader", is_leader=True)
        rat = Hero.objects.create(warband=self.rival, name="Skulk", unit_type="Leader", is_leader=True)
        units = {self.player: [f"hero:{abbot.id}"], self.viewer: [f"hero:{rat.id}"]}
        battle_id = self.to_postbattle(units, winners=[self.warband])
        self.assertEqual((self.record(self.warband), self.record(self.rival)), ((1, None), (None, 1)))
        self.assertIn((self.warband.id, "untouched_triumph"), self.moments(battle_id))

        with mock.patch("apps.battles.views.change_result.send_warband_changed") as changed:
            self.ok(self.change(self.campaign_owner, battle_id, [self.rival.id]))

        self.assertEqual(self.battle(battle_id).winner_warband_ids_json, [self.rival.id])
        self.assertEqual((self.record(self.warband), self.record(self.rival)), ((0, 1), (1, 0)))
        # the old result line stays; the change is a line of its own, in the server's words
        self.assertEqual([line["result"] for line in self.lines(self.warband, "complete")], ["won"])
        [mine] = self.lines(self.warband, "result_changed")
        self.assertEqual((mine["result"], mine["was"], mine["battle_id"]), ("lost", "won", battle_id))
        battle = self.battle(battle_id)
        self.assertEqual(mine["message"], f"owner changed the result of Battle {battle.number}: lost (was won).")
        self.assertEqual(self.lines(self.rival, "result_changed")[0]["against"], ["Monks"])
        # the moments are written again from the new winner
        self.assertIn((self.rival.id, "untouched_triumph"), self.moments(battle_id))
        self.assertNotIn((self.warband.id, "untouched_triumph"), self.moments(battle_id))
        event = BattleEvent.objects.filter(battle_id=battle_id).order_by("id").last()
        assert event is not None
        self.assertEqual(event.type, "battle_results_confirmed")
        self.assertEqual(event.payload_json["changed_from"], [self.warband.id])
        self.assertEqual(sorted(call.args[1] for call in changed.call_args_list), sorted([self.warband.id, self.rival.id]))  # fmt: skip

    def test_the_same_result_again_changes_nothing(self):
        battle_id = self.to_postbattle(winners=[self.warband])
        self.ok(self.change(self.admin, battle_id, [self.rival.id]))
        events = self.event_types(battle_id)

        self.ok(self.change(self.admin, battle_id, [self.rival.id]))

        self.assertEqual(self.event_types(battle_id), events)
        self.assertEqual((self.record(self.warband), self.record(self.rival)), ((0, 1), (1, 0)))
        self.assertEqual(len(self.lines(self.warband, "result_changed")), 1)

    def test_no_winner_takes_both_off_and_a_winner_puts_them_back(self):
        battle_id = self.to_postbattle(winners=[self.warband])

        self.ok(self.change(self.campaign_owner, battle_id, []))
        self.assertEqual((self.record(self.warband), self.record(self.rival)), ((0, None), (None, 0)))
        self.assertEqual(self.lines(self.rival, "result_changed")[0]["message"].split(": ")[1], "no winner (was lost).")

        self.ok(self.change(self.campaign_owner, battle_id, [self.warband.id]))
        self.assertEqual((self.record(self.warband), self.record(self.rival)), ((1, None), (None, 1)))

    def test_a_reported_result_changes_too(self):
        body = {
            "participant_user_ids": [self.viewer.id],
            "winner_warband_ids": [self.rival.id],
            "scenario": "Ford",
            "battle_date": "2026-11-01",
        }
        reported = self.ok(self.post_as(self.player, f"{self.battles_url()}report-result/", body), 201)
        battle_id = reported.data["battle"]["id"]
        self.ok(self.post_as(self.viewer, self.url(battle_id, "approve-result")))
        self.assertEqual(self.battle(battle_id).status, "ended")

        self.ok(self.change(self.campaign_owner, battle_id, [self.warband.id]))

        self.assertEqual((self.record(self.warband), self.record(self.rival)), ((1, 0), (0, 1)))

    def test_applied_experience_stays_and_nothing_warns(self):
        hero = Hero.objects.create(warband=self.warband, name="Abbot", unit_type="Leader", is_leader=True)
        key = f"hero:{hero.id}"
        battle_id = self.to_postbattle({self.player: [key], self.viewer: []}, winners=[self.warband])
        self.ok(self.finalize(self.player, battle_id, draft({key: unit_result(key, xp=2)})))
        hero.refresh_from_db()
        xp = hero.xp

        answer = self.ok(self.change(self.campaign_owner, battle_id, [self.rival.id])).data

        hero.refresh_from_db()
        self.assertEqual(hero.xp, xp)
        self.assertFalse(answer.get("warnings"))

    def test_a_player_still_in_his_aftermath_gets_suggestions_for_the_new_result(self):
        battle_id = self.to_postbattle(winners=[self.warband])
        self.battle_events.reset_mock()

        self.ok(self.change(self.campaign_owner, battle_id, [self.rival.id]))

        [call] = self.battle_events.call_args_list
        self.assertEqual(set(call.kwargs["postbattle"]["suggested"]), {str(self.player.id), str(self.viewer.id)})


class ChangeResultRefusalTests(BattleTestCase):
    def change(self, user: Any, battle_id: int, winners: list[int]) -> Any:
        return self.post_as(user, self.url(battle_id, "change-result"), {"winners": winners})

    def test_only_the_owner_and_admins_change_it(self):
        battle_id = self.to_postbattle(winners=[self.warband])
        membership = CampaignMembership.objects.get(campaign=self.campaign, user=self.viewer)
        permission = CampaignPermission.objects.get(code="manage_battles")
        CampaignMembershipPermission.objects.create(membership=membership, permission=permission)

        for user in (self.player, self.viewer):  # the viewer holds manage_battles
            with self.subTest(user=user.username):
                for answer in (
                    self.change(user, battle_id, [self.rival.id]),
                    self.get_as(user, self.url(battle_id, "change-result")),
                ):
                    self.assertEqual((answer.status_code, answer.data["code"]), (403, "change_results_not_allowed"))
        self.assertEqual(self.battle(battle_id).winner_warband_ids_json, [self.warband.id])
        self.assertEqual(self.change(self.outsider, battle_id, []).status_code, 404)

    def test_only_an_ended_battle_and_its_own_warbands(self):
        active = self.to_active()
        answer = self.change(self.campaign_owner, active, [self.rival.id])
        self.assertEqual((answer.status_code, answer.data["code"]), (400, "battle_not_ended"))
        self.finish(active, [self.warband])

        answer = self.change(self.campaign_owner, active, [999999])

        self.assertEqual(answer.status_code, 400, answer.data)
        self.assertEqual(self.battle(active).winner_warband_ids_json, [self.warband.id])

    def test_an_archived_campaign_is_read_only(self):
        battle_id = self.to_postbattle(winners=[self.warband])
        Campaign.objects.filter(id=self.campaign.id).update(archived_at=timezone.now())

        answer = self.change(self.campaign_owner, battle_id, [self.rival.id])

        self.assertEqual((answer.status_code, answer.data["code"]), (403, "campaign_archived"))
        self.assertEqual(self.battle(battle_id).winner_warband_ids_json, [self.warband.id])
        self.assertEqual(self.record(self.warband), (1, None))
        self.ok(self.get_as(self.campaign_owner, self.url(battle_id, "change-result")))  # reading stays


class ChangeResultQueryTests(BattleTestCase):
    def test_the_choices_and_the_change_cost_the_same_with_more_warbands(self):
        battle_id = self.to_postbattle(winners=[self.warband])
        url = self.url(battle_id, "change-result")
        self.client.force_authenticate(user=self.campaign_owner)
        with self.assertNumQueries(2):
            choices = self.client.get(url).data
        self.assertEqual(
            [(row["name"], row["result"]) for row in choices["warbands"]], [("Monks", "won"), ("Rats", "lost")]
        )
        with self.assertNumQueries(22):  # +1: the battle's accolades written again with its moments (apps/accolades)
            self.ok(self.client.post(url, {"winners": [self.rival.id]}, format="json"))

        BattleParticipant.objects.create(
            battle_id=battle_id,
            user=self.admin,
            warband=self.warband.__class__.objects.create(campaign=self.campaign, user=self.admin, name="Owls"),
            status=BattleParticipant.STATUS_CONFIRMED_POSTBATTLE,
        )
        with self.assertNumQueries(2):
            self.client.get(url)
        with self.assertNumQueries(22):
            self.ok(self.client.post(url, {"winners": [self.warband.id]}, format="json"))
        self.assertEqual(Battle.objects.get(id=battle_id).winner_warband_ids_json, [self.warband.id])
