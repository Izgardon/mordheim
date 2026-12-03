"""Who plays whom, the endpoint (`GET campaigns/<id>/battles/pairings/`; William, 3 Dec 2026: "Who plays who could be
good as a button/view in the battle modal when initiating one. It should take everyone into account and consider
multiplayer battles as well."): every active warband of an active member, its games and rematches as numbering.py
counts them, and its player's state, in a fixed number of queries; any member of a live campaign."""

from typing import Any

from django.utils import timezone

from apps.campaigns.models import Campaign, CampaignMembership
from apps.warbands.models import Hero, Warband
from apps.warbands.tests.roster_support import _user

from .battle_support import BattleTestCase


class PairingsCase(BattleTestCase):
    def pairings_url(self, campaign: Campaign | None = None) -> str:
        return f"/api/campaigns/{(campaign or self.campaign).id}/battles/pairings/"

    def pairings(self, user: Any) -> dict[str, Any]:
        return dict(self.ok(self.get_as(user, self.pairings_url())).data)

    def lines(self, payload: dict[str, Any]) -> dict[int, list[str]]:
        return {row["warband_id"]: row["lines"] for row in payload["warbands"]}

    def add_player(self, email: str, warband: str) -> tuple[Any, Warband]:
        user = _user(email)
        CampaignMembership.objects.create(campaign=self.campaign, user=user, role=self.membership_role())
        made = Warband.objects.create(campaign=self.campaign, user=user, name=warband)
        Hero.objects.create(warband=made, name=f"{warband} captain", unit_type="Captain", xp=20)
        return user, made

    def membership_role(self) -> Any:
        return CampaignMembership.objects.get(campaign=self.campaign, user=self.player).role


class PairingsTests(PairingsCase):
    def test_every_warband_with_the_readers_first_and_his_game(self):
        payload = self.pairings(self.player)
        self.assertEqual(payload["you"], self.warband.id)
        self.assertEqual([row["warband_id"] for row in payload["warbands"]], [self.warband.id, self.rival.id])
        self.assertEqual(payload["warbands"][0]["player"], "You")
        self.assertEqual([game["warband_ids"] for game in payload["yours"]], [[self.warband.id, self.rival.id]])
        self.assertEqual(payload["round"][0]["warband_ids"], [self.warband.id, self.rival.id])
        self.assertTrue(payload["round"][0]["yours"])

    def test_a_member_without_a_warband_sees_the_round_alone(self):
        payload = self.pairings(self.admin)
        self.assertEqual((payload["you"], payload["yours"]), (None, []))
        self.assertEqual(len(payload["round"]), 1)

    def test_games_played_and_rematches_count_as_the_battle_number_does(self):
        self.to_active()  # a started battle is a game played by both
        payload = self.pairings(self.manager)
        self.assertEqual({row["warband_id"]: row["games"] for row in payload["warbands"]}, {self.warband.id: 1, self.rival.id: 1})  # fmt: skip
        self.assertIn("Played once already", payload["round"][0]["lines"])

    def test_a_cancelled_battle_counts_nothing(self):
        self.cancel(self.create_battle())
        payload = self.pairings(self.player)
        self.assertEqual([row["games"] for row in payload["warbands"]], [0, 0])
        self.assertNotIn("Played once already", payload["round"][0]["lines"])

    def test_whoever_is_behind_is_told(self):
        self.to_active()
        _, crows = self.add_player("crows@example.com", "Crows")
        self.assertEqual(self.lines(self.pairings(self.player))[crows.id], ["Behind by 1 game"])

    def test_an_invitation_and_a_fight_say_so(self):
        battle_id = self.create_battle()
        number = self.battle(battle_id).number
        self.assertEqual(self.lines(self.pairings(self.player))[self.rival.id], [f"Invited to Battle {number}"])
        self.assertEqual(self.lines(self.pairings(self.viewer))[self.warband.id], [f"In Battle {number}"])
        self.cancel(battle_id)

        fight = self.to_active()
        rows = {row["warband_id"]: row for row in self.pairings(self.manager)["warbands"]}
        fighting = f"Fighting in Battle {self.battle(fight).number}: can't be invited"
        self.assertEqual(rows[self.rival.id]["lines"], [fighting])
        self.assertEqual((rows[self.rival.id]["ready"], rows[self.rival.id]["can_invite"]), (False, False))

    def test_his_post_battle_says_so(self):
        battle_id = self.to_postbattle()
        payload = self.pairings(self.manager)
        self.assertEqual(self.lines(payload)[self.rival.id], [f"In the post battle of Battle {self.battle(battle_id).number}"])  # fmt: skip

    def test_a_removed_member_and_a_deleted_account_are_left_out(self):
        gone, gone_band = self.add_player("gone@example.com", "Gone")
        left, left_band = self.add_player("left@example.com", "Left")
        gone.is_active = False
        gone.save(update_fields=["is_active"])
        CampaignMembership.objects.filter(campaign=self.campaign, user=left).delete()
        ids = [row["warband_id"] for row in self.pairings(self.player)["warbands"]]
        self.assertNotIn(gone_band.id, ids)
        self.assertNotIn(left_band.id, ids)

    def test_an_odd_count_plays_a_three_player_game(self):
        self.add_player("crows@example.com", "Crows")
        payload = self.pairings(self.player)
        self.assertEqual([len(game["warband_ids"]) for game in payload["round"]], [3])
        self.assertEqual([len(game["warband_ids"]) for game in payload["yours"]], [2, 2, 3])


class PairingsAccessTests(PairingsCase):
    def test_an_outsider_is_not_found(self):
        self.assertEqual(self.get_as(self.outsider, self.pairings_url()).status_code, 404)

    def test_an_archived_campaign_is_refused(self):
        Campaign.objects.filter(id=self.campaign.id).update(archived_at=timezone.now())
        self.assertEqual(self.get_as(self.player, self.pairings_url()).status_code, 403)

    def test_a_workshop_is_refused(self):
        Campaign.objects.filter(id=self.campaign.id).update(kind="workshop", workshop_owner=self.player)
        self.assertEqual(self.get_as(self.player, self.pairings_url()).status_code, 403)


class PairingsQueryBudgetTests(PairingsCase):
    """Access, warbands, three for the ratings, the games played and the players' states: seven, however many."""

    def test_seven_queries_with_two_warbands(self):
        self.to_active()
        self.client.force_authenticate(user=self.manager)
        with self.assertNumQueries(7):
            self.ok(self.client.get(self.pairings_url()))

    def test_seven_queries_with_six_warbands_and_more_battles(self):
        self.to_active()
        extras = [self.add_player(f"extra{n}@example.com", f"Extra {n}")[0] for n in range(4)]
        self.create_battle([extras[1]], creator=extras[0])
        self.client.force_authenticate(user=self.manager)
        with self.assertNumQueries(7):
            response = self.ok(self.client.get(self.pairings_url()))
        self.assertEqual(len(response.data["warbands"]), 6)
