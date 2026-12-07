from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient, APITestCase

from apps.battles.models import Battle, BattleKill, BattleParticipant
from apps.battles.services.taken_out import counted_kills
from apps.campaigns.models import (
    Campaign,
    CampaignMembership,
    CampaignRole,
    PivotalMoment,
)
from apps.exploration.testing import seed_book_chart
from apps.hirelings.fees import make_fee
from apps.items.models import Item
from apps.special.models import Special
from apps.warbands.models import (
    Henchman,
    HenchmenGroup,
    HenchmenGroupItem,
    Hero,
    HeroItem,
    HeroSpecial,
    Hireling,
    HirelingItem,
    Warband,
    WarbandItem,
    WarbandLog,
    WarbandResource,
    WarbandTrade,
)


def kill_lines(history: dict) -> list[tuple]:
    """A kill history's kills (William, 29 Nov 2026: "only list names of people they have killed"): the victim's name
    and which member scored it, for a group."""
    return [(kill["name"], kill["henchman_id"]) for kill in history["killed"]]


class BattleApiTests(APITestCase):
    client: APIClient

    def setUp(self):
        self.client = APIClient()
        cache.clear()
        seed_book_chart()  # the post-game explores by the book's chart (apps/exploration)
        self.user_model = get_user_model()
        self.password = "testpass123"

        self.owner_role = CampaignRole.objects.get(slug="owner")
        self.player_role = CampaignRole.objects.get(slug="player")
        self.admin_role = CampaignRole.objects.get(slug="admin")

        self.owner = self._create_user("owner@example.com", "Owner")
        self.player = self._create_user("player@example.com", "Player")
        self.third = self._create_user("third@example.com", "Third")

        self.campaign = Campaign.objects.create(
            name="Shadows Over Mordheim",
            join_code="ABC123",
            in_progress=True,  # started: no campaign_not_started warning (BUG-77)
        )
        CampaignMembership.objects.create(
            campaign=self.campaign,
            user=self.owner,
            role=self.owner_role,
        )
        CampaignMembership.objects.create(
            campaign=self.campaign,
            user=self.player,
            role=self.player_role,
        )
        CampaignMembership.objects.create(
            campaign=self.campaign,
            user=self.third,
            role=self.player_role,
        )

        self.owner_warband = Warband.objects.create(
            campaign=self.campaign,
            user=self.owner,
            name="Iron Vultures",
        )
        self.player_warband = Warband.objects.create(
            campaign=self.campaign,
            user=self.player,
            name="Night Razors",
        )
        self.third_warband = Warband.objects.create(
            campaign=self.campaign,
            user=self.third,
            name="Ash Hounds",
        )

    def _create_user(self, email, name=""):
        return self.user_model.objects.create_user(
            username=email,
            email=email,
            password=self.password,
            first_name=name,
        )

    def _create_battle(self, scenario="Scavenger Hunt"):
        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/",
            {
                "participant_user_ids": [self.owner.id, self.player.id],
                "scenario": scenario,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        return response.data

    def _create_reported_result(
        self,
        participant_user_ids,
        winner_warband_ids,
        scenario="Street Brawl",
        battle_date="2026-03-10",
    ):
        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/report-result/",
            {
                "scenario": scenario,
                "battle_date": battle_date,
                "participant_user_ids": participant_user_ids,
                "winner_warband_ids": winner_warband_ids,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        return response.data

    def _live(self, user, battle_id, action, body):
        """A unit-kill/ or unit-ooa/ post: kills and out of action change only through these (BUG-44)."""
        self.client.force_authenticate(user=user)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/{action}/", body, format="json"
        )
        self.assertEqual(response.status_code, 201, response.data)

    def _kill_pair(self) -> tuple[str, str]:
        """A hero of the owner's warband and one of the player's, as unit keys: a killer and his victim."""
        wolf = Hero.objects.create(warband=self.owner_warband, name="Wolf", unit_type="Captain")
        claw = Hero.objects.create(warband=self.player_warband, name="Claw", unit_type="Assassin")
        return f"hero:{wolf.id}", f"hero:{claw.id}"

    def _ready_both_and_start(self, battle_id):
        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/ready/",
            {"ready": True},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/ready/",
            {"ready": True},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/start/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "active")

    def test_create_battle_initial_state(self):
        data = self._create_battle(scenario="Night Raid")

        self.assertEqual(data["battle"]["status"], "inviting")
        self.assertEqual(data["battle"]["scenario"], "Night Raid")
        self.assertEqual(len(data["participants"]), 2)
        participant_statuses = {entry["user"]["id"]: entry["status"] for entry in data["participants"]}
        self.assertEqual(participant_statuses[self.owner.id], "accepted")
        self.assertEqual(participant_statuses[self.player.id], "invited")
        self.assertEqual(len(data["events"]), 1)

    def test_create_battle_requires_scenario(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/",
            {"participant_user_ids": [self.owner.id, self.player.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data.get("detail"), "scenario is required")

    def test_create_battle_warns_about_a_busy_participant(self):
        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/",
            {
                "participant_user_ids": [self.player.id, self.third.id],
                "scenario": "Occupied Streets",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/",
            {
                "participant_user_ids": [self.owner.id, self.player.id],
                "scenario": "Second Clash",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)  # decision 1: warn and allow
        self.assertEqual([warning["user_id"] for warning in response.data["warnings"]], [self.player.id])

    def test_create_reported_result_initial_state(self):
        data = self._create_reported_result(
            [self.player.id, self.third.id],
            [self.owner_warband.id, self.third_warband.id],
        )

        self.assertEqual(data["battle"]["flow_type"], "reported_result")
        self.assertEqual(data["battle"]["status"], "reported_result_pending")
        self.assertEqual(data["battle"]["scenario"], "Street Brawl")
        self.assertEqual(
            data["battle"]["winner_warband_ids_json"],
            [self.owner_warband.id, self.third_warband.id],
        )
        participant_statuses = {entry["user"]["id"]: entry["status"] for entry in data["participants"]}
        self.assertEqual(participant_statuses[self.owner.id], "reported_result_approved")
        self.assertEqual(participant_statuses[self.player.id], "reported_result_pending")
        self.assertEqual(participant_statuses[self.third.id], "reported_result_pending")

        battle = Battle.objects.get(id=data["battle"]["id"])
        self.assertIsNotNone(battle.ended_at)
        self.assertEqual(timezone.localtime(battle.ended_at).date().isoformat(), "2026-03-10")

    def test_create_reported_result_requires_valid_battle_date(self):
        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/report-result/",
            {
                "scenario": "Street Brawl",
                "battle_date": "not-a-date",
                "participant_user_ids": [self.player.id],
                "winner_warband_ids": [self.owner_warband.id],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data.get("detail"), "battle_date must be a valid date")

    def test_approving_reported_result_commits_wins_losses_and_logs(self):
        data = self._create_reported_result(
            [self.player.id],
            [self.owner_warband.id],
        )
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/approve-result/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "ended")

        self.owner_warband.refresh_from_db()
        self.player_warband.refresh_from_db()
        self.assertEqual(self.owner_warband.wins, 1)
        self.assertEqual(self.player_warband.losses, 1)

        owner_log = WarbandLog.objects.filter(
            warband=self.owner_warband,
            feature="battle",
            entry_type="complete",
        ).first()
        player_log = WarbandLog.objects.filter(
            warband=self.player_warband,
            feature="battle",
            entry_type="complete",
        ).first()
        assert owner_log is not None
        assert player_log is not None
        self.assertEqual(owner_log.payload.get("result"), "won")
        self.assertEqual(owner_log.payload.get("against"), [self.player_warband.name])
        self.assertEqual(player_log.payload.get("result"), "lost")
        self.assertEqual(player_log.payload.get("against"), [self.owner_warband.name])
        self.assertFalse(PivotalMoment.objects.filter(battle_id=battle_id).exists())

    def test_declining_reported_result_cancels_without_logs_or_record_changes(self):
        data = self._create_reported_result(
            [self.player.id],
            [self.owner_warband.id],
        )
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/decline-result/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "canceled")

        self.owner_warband.refresh_from_db()
        self.player_warband.refresh_from_db()
        self.assertIsNone(self.owner_warband.wins)
        self.assertIsNone(self.player_warband.losses)
        self.assertFalse(
            WarbandLog.objects.filter(
                feature="battle",
                entry_type="complete",
                warband_id__in=[self.owner_warband.id, self.player_warband.id],
            ).exists()
        )

    def test_reported_result_pending_participants_can_still_start_normal_battle(self):
        self._create_reported_result(
            [self.player.id],
            [self.owner_warband.id],
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/",
            {
                "participant_user_ids": [self.owner.id, self.player.id],
                "scenario": "Fresh Clash",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)

    def test_confirmed_postbattle_participant_can_start_new_battle(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )
        resource = WarbandResource.objects.create(
            warband=self.owner_warband,
            name="Wyrdstone",
            amount=0,
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
                "unit_information_json": {
                    f"hero:{owner_hero.id}": {
                        "kill_count": 1,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "ended")  # the End decides the winner

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {
                        "dice_values": [4],
                        "resource_id": resource.id,
                    },
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 1,
                            "xp_earned": 2,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        owner_participant = BattleParticipant.objects.get(battle_id=battle_id, user=self.owner)
        self.assertEqual(owner_participant.status, BattleParticipant.STATUS_CONFIRMED_POSTBATTLE)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/",
            {
                "participant_user_ids": [self.owner.id, self.third.id],
                "scenario": "Fresh Battle",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)

    def test_start_requires_all_ready(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/start/",
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.data.get("detail"),
            "Waiting for all participants to accept invitation",
        )

    def test_creator_can_end_battle_and_finalize_postbattle(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Night Claw",
            unit_type="Assassin Adept",
        )
        injury_special = Special.objects.create(
            campaign=self.campaign,
            name="Battle Scar",
            type="Injury",
            description="Postbattle injury",
        )
        resource = WarbandResource.objects.create(
            warband=self.owner_warband,
            name="Shards",
            amount=0,
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        kill = {"killer_unit_key": f"hero:{owner_hero.id}", "victim_unit_key": f"hero:{player_hero.id}"}
        self._live(self.owner, battle_id, "unit-kill", kill)
        self._live(self.owner, battle_id, "unit-kill", kill)
        self._live(self.owner, battle_id, "unit-ooa", {"unit_key": f"hero:{owner_hero.id}", "out_of_action": True})

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "ended")  # the End decides the winner
        self.assertEqual(response.data["battle"]["winner_warband_ids_json"], [self.owner_warband.id])

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/postbattle/",
            {
                "postbattle_json": {
                    "exploration": {
                        "dice_values": [5],
                        "resource_id": resource.id,
                    },
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": True,
                            "kill_count": 2,
                            "xp_earned": 4,
                            "dead": True,
                            "special_ids": [injury_special.id],
                            "death_rolls": [
                                {
                                    "roll_type": "d66",
                                    "rolls": [1, 1],
                                    "result_code": "11",
                                    "result_label": "Dead",
                                    "dead_suggestion": True,
                                }
                            ],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        owner_participant = BattleParticipant.objects.get(battle_id=battle_id, user=self.owner)
        self.assertEqual(  # the draft keeps the roll (decision 9, BUG-71)
            owner_participant.postbattle_json.get("exploration"),
            {
                "dice_values": [5],
                "resource_id": resource.id,
                "amount_override": None,
                "previous_rolls": [],
                "amount": 1,
                "places": [],  # no multiple among the chosen dice
            },
        )
        self.assertEqual(  # each roll is logged as it locks in, once (William, 29 Nov 2026)
            WarbandLog.objects.filter(
                warband=self.owner_warband, feature="personnel", entry_type="serious_injury"
            ).count(),
            1,
        )

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/postbattle/",
            {
                "postbattle_json": {
                    "exploration": {
                        "dice_values": [5],
                        "resource_id": resource.id,
                    },
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": True,
                            "kill_count": 2,
                            "xp_earned": 4,
                            "dead": True,
                            "special_ids": [injury_special.id],
                            "serious_injury_rolls": [
                                {
                                    "roll_type": "d66",
                                    "rolls": [1, 1],
                                    "result_code": "11",
                                    "result_label": "Dead",
                                    "dead_suggestion": True,
                                }
                            ],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        injuries = WarbandLog.objects.filter(
            warband=self.owner_warband, feature="personnel", entry_type="serious_injury"
        )
        self.assertEqual(injuries.count(), 1)  # the same roll saved again: still the one line

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {
                        "dice_values": [5],
                        "resource_id": resource.id,
                    },
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": True,
                            "kill_count": 2,
                            "xp_earned": 4,
                            "dead": True,
                            "special_ids": [injury_special.id],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "ended")  # the End decides the winner

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "unit_results": {
                        f"hero:{player_hero.id}": {
                            "unit_name": player_hero.name,
                            "unit_kind": "hero",
                            "unit_type": player_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "ended")

        owner_hero.refresh_from_db()
        self.assertEqual(counted_kills().filter(killer_hero=owner_hero).count(), 2)
        self.assertEqual(float(owner_hero.xp), 4.0)
        self.assertTrue(owner_hero.dead)
        self.assertTrue(HeroSpecial.objects.filter(hero=owner_hero, special=injury_special).exists())

        player_hero.refresh_from_db()
        self.assertEqual(float(player_hero.xp), 1.0)

        resource.refresh_from_db()
        self.assertEqual(resource.amount, 1)
        battle_complete_log = WarbandLog.objects.filter(
            warband=self.owner_warband,
            feature="battle",
            entry_type="complete",
        ).first()
        assert battle_complete_log is not None
        self.assertEqual(
            battle_complete_log.payload,
            {
                "result": "won",
                "with": [],
                "against": [self.player_warband.name],
            },
        )
        exploration_log = WarbandLog.objects.filter(
            warband=self.owner_warband,
            feature="battle",
            entry_type="exploration",
        ).first()
        assert exploration_log is not None
        self.assertEqual(
            exploration_log.payload,
            {"dice": [5], "amount": 1, "amount_override": None, "resource": "Shards", "rerolls": [], "places": []},
        )
        self.assertFalse(
            WarbandLog.objects.filter(
                warband=self.owner_warband,
                feature="postbattle",
            ).exists()
        )

        battle = Battle.objects.get(id=battle_id)
        self.assertIsNotNone(battle.post_processed_at)
        self.assertEqual(battle.winner_warband_ids_json, [self.owner_warband.id])
        self.owner_warband.refresh_from_db()
        self.player_warband.refresh_from_db()
        self.assertEqual(self.owner_warband.wins, 1)
        self.assertEqual(self.player_warband.losses, 1)

        response = self.client.get(f"/api/warbands/{self.owner_warband.id}/heroes/detail/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, [])

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/skip-postbattle/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        owner_hero.refresh_from_db()
        self.assertEqual(counted_kills().filter(killer_hero=owner_hero).count(), 2)

    def test_postbattle_save_preserves_upkeep_while_clearing_exploration(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )
        owner_hireling = Hireling.objects.create(
            warband=self.owner_warband,
            name="Johann",
            unit_type="Pit Fighter",
            upkeep_fee=make_fee(gold=15),
        )
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Night Claw",
            unit_type="Assassin Adept",
        )
        resource = WarbandResource.objects.create(
            warband=self.owner_warband,
            name="Shards",
            amount=0,
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
                "unit_information_json": {
                    f"hero:{owner_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
                "unit_information_json": {
                    f"hero:{player_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/postbattle/",
            {
                "postbattle_json": {
                    "exploration": {
                        "dice_values": [5],
                        "resource_id": resource.id,
                    },
                    "upkeep": {
                        "pay_upkeep": True,
                        "entries": {
                            f"hireling:{owner_hireling.id}": {
                                "unit_name": owner_hireling.name,
                                "cost": 12,
                            }
                        },
                    },
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        owner_participant = BattleParticipant.objects.get(battle_id=battle_id, user=self.owner)
        self.assertEqual(  # the draft keeps the roll (decision 9, BUG-71)
            owner_participant.postbattle_json.get("exploration"),
            {
                "dice_values": [5],
                "resource_id": resource.id,
                "amount_override": None,
                "previous_rolls": [],
                "amount": 1,
                "places": [],  # no multiple among the chosen dice
            },
        )
        self.assertEqual(
            owner_participant.postbattle_json.get("upkeep"),
            {
                "pay_upkeep": True,
                "entries": {
                    f"hireling:{owner_hireling.id}": {
                        "unit_name": owner_hireling.name,
                        "cost": 12,
                    }
                },
            },
        )

    def test_postbattle_save_persists_finds(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Night Claw",
            unit_type="Assassin Adept",
        )
        lucky_charm = Item.objects.create(
            name="Lucky Charm",
            type="Miscellaneous",
            flavour="A reliable trinket.",
        )
        lucky_charm.availabilities.create(cost=15, rarity=8)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
                "unit_information_json": {
                    f"hero:{owner_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
                "unit_information_json": {
                    f"hero:{player_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "finds": {
                        "gold_crowns": 13,
                        "items": [
                            {
                                "item_id": lucky_charm.id,
                                "name": lucky_charm.name,
                                "type": lucky_charm.type,
                                "cost": 15,
                            }
                        ],
                    },
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        owner_participant = BattleParticipant.objects.get(battle_id=battle_id, user=self.owner)
        self.assertEqual(
            owner_participant.postbattle_json.get("finds"),
            {
                "gold_crowns": 13,
                "items": [
                    {
                        "item_id": lucky_charm.id,
                        "name": lucky_charm.name,
                        "type": lucky_charm.type,
                        "cost": 15,
                    }
                ],
            },
        )

    def test_finalize_postbattle_creates_reward_trade_and_stash_items_for_finds(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Night Claw",
            unit_type="Assassin Adept",
        )
        lucky_charm = Item.objects.create(
            name="Lucky Charm",
            type="Miscellaneous",
            flavour="A reliable trinket.",
        )
        lucky_charm.availabilities.create(cost=15, rarity=8)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
                "unit_information_json": {
                    f"hero:{owner_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
                "unit_information_json": {
                    f"hero:{player_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "finds": {
                        "gold_crowns": 17,
                        "items": [
                            {
                                "item_id": lucky_charm.id,
                                "name": lucky_charm.name,
                                "type": lucky_charm.type,
                                "cost": 15,
                            },
                            {
                                "item_id": lucky_charm.id,
                                "name": lucky_charm.name,
                                "type": lucky_charm.type,
                                "cost": 15,
                            },
                        ],
                    },
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        reward_trade = WarbandTrade.objects.filter(
            warband=self.owner_warband,
            action="Reward",
        ).first()
        assert reward_trade is not None
        self.assertEqual(reward_trade.description, "Battle reward")
        self.assertEqual(reward_trade.price, 17)

        stash_item = WarbandItem.objects.filter(
            warband=self.owner_warband,
            item=lucky_charm,
        ).first()
        assert stash_item is not None
        self.assertEqual(stash_item.quantity, 2)
        self.assertEqual(stash_item.cost, 15)

        finds_log = WarbandLog.objects.filter(
            warband=self.owner_warband,
            feature="battle",
            entry_type="finds",
        ).first()
        assert finds_log is not None
        self.assertEqual(finds_log.payload.get("gold_crowns"), 17)
        self.assertEqual(
            finds_log.payload.get("items"),
            [
                {
                    "item_id": lucky_charm.id,
                    "name": lucky_charm.name,
                    "type": lucky_charm.type,
                    "cost": 15,
                },
                {
                    "item_id": lucky_charm.id,
                    "name": lucky_charm.name,
                    "type": lucky_charm.type,
                    "cost": 15,
                },
            ],
        )

    def test_finalize_postbattle_uses_lowest_available_cost_for_multi_availability_finds(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Night Claw",
            unit_type="Assassin Adept",
        )
        variable_find = Item.objects.create(
            name="Map Fragment",
            type="Miscellaneous",
            flavour="Not priced the same for everyone.",
        )
        variable_find.availabilities.create(cost=10, rarity=8)
        variable_find.availabilities.create(cost=25, rarity=10)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
                "unit_information_json": {
                    f"hero:{owner_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
                "unit_information_json": {
                    f"hero:{player_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "finds": {
                        "gold_crowns": 0,
                        "items": [
                            {
                                "item_id": variable_find.id,
                                "name": variable_find.name,
                                "type": variable_find.type,
                                "cost": 10,
                            }
                        ],
                    },
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        stash_item = WarbandItem.objects.filter(warband=self.owner_warband, item=variable_find).first()
        assert stash_item is not None
        self.assertEqual(stash_item.cost, 10)

    def test_finalize_postbattle_rejects_finds_without_any_available_cost(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Night Claw",
            unit_type="Assassin Adept",
        )
        costless_find = Item.objects.create(
            name="Strange Token",
            type="Miscellaneous",
            flavour="Missing all availability costs.",
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
                "unit_information_json": {
                    f"hero:{owner_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
                "unit_information_json": {
                    f"hero:{player_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "finds": {
                        "gold_crowns": 0,
                        "items": [
                            {
                                "item_id": costless_find.id,
                                "name": costless_find.name,
                                "type": costless_find.type,
                                "cost": None,
                            }
                        ],
                    },
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.data.get("detail"),
            "One or more found items no longer have an available cost",
        )

    def test_finalize_postbattle_creates_upkeep_trade_even_without_gold(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )
        owner_hireling = Hireling.objects.create(
            warband=self.owner_warband,
            name="Johann",
            unit_type="Pit Fighter",
            upkeep_fee=make_fee(gold=15),
        )
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Night Claw",
            unit_type="Assassin Adept",
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
                "unit_information_json": {
                    f"hero:{owner_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
                "unit_information_json": {
                    f"hero:{player_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "upkeep": {
                        "pay_upkeep": True,
                        "entries": {
                            f"hireling:{owner_hireling.id}": {
                                "unit_name": owner_hireling.name,
                                "cost": 15,
                            }
                        },
                    },
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "upkeep": {"pay_upkeep": True, "entries": {}},
                    "unit_results": {
                        f"hero:{player_hero.id}": {
                            "unit_name": player_hero.name,
                            "unit_kind": "hero",
                            "unit_type": player_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        upkeep_trade = WarbandTrade.objects.filter(
            warband=self.owner_warband,
            action="Upkeep",
        ).first()
        assert upkeep_trade is not None
        self.assertEqual(upkeep_trade.description, "Post battle upkeep")
        self.assertEqual(upkeep_trade.price, -15)
        self.assertEqual(upkeep_trade.notes, "Johann: 15 gc")

    def test_finalize_postbattle_skips_upkeep_trade_when_unchecked(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )
        owner_hireling = Hireling.objects.create(
            warband=self.owner_warband,
            name="Johann",
            unit_type="Pit Fighter",
            upkeep_fee=make_fee(gold=15),
        )
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Night Claw",
            unit_type="Assassin Adept",
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
                "unit_information_json": {
                    f"hero:{owner_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
                "unit_information_json": {
                    f"hero:{player_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "upkeep": {
                        "pay_upkeep": False,
                        "entries": {
                            f"hireling:{owner_hireling.id}": {
                                "unit_name": owner_hireling.name,
                                "cost": 15,
                            }
                        },
                    },
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "upkeep": {"pay_upkeep": True, "entries": {}},
                    "unit_results": {
                        f"hero:{player_hero.id}": {
                            "unit_name": player_hero.name,
                            "unit_kind": "hero",
                            "unit_type": player_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.assertFalse(
            WarbandTrade.objects.filter(
                warband=self.owner_warband,
                action="Upkeep",
            ).exists()
        )

    def test_unit_kill_records_battle_role_snapshots(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
            is_leader=True,
        )
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Ogre Mage",
            unit_type="Ogre",
            large=True,
            caster="Wizard",
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/unit-kill/",
            {
                "killer_unit_key": f"hero:{owner_hero.id}",
                "victim_unit_key": f"hero:{player_hero.id}",
                "earned_xp": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        payload = response.data["events"][0]["payload_json"]
        self.assertEqual(payload["killer"]["name"], owner_hero.name)
        self.assertTrue(payload["killer"]["is_leader"])
        self.assertFalse(payload["killer"]["is_caster"])
        self.assertEqual(payload["victim"]["name"], player_hero.name)
        self.assertTrue(payload["victim"]["is_caster"])
        self.assertEqual(payload["victim"]["caster_type"], "Wizard")
        self.assertTrue(payload["victim"]["is_large"])

    def test_warband_hero_kill_history_returns_named_kills_and_counts(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Night Claw",
            unit_type="Assassin Adept",
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/unit-kill/",
            {
                "killer_unit_key": f"hero:{owner_hero.id}",
                "victim_unit_key": f"hero:{player_hero.id}",
                "earned_xp": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)

        Battle.objects.filter(id=battle_id).update(status=Battle.STATUS_ENDED)  # ended battles only (BUG-11)
        BattleKill.objects.filter(battle_id=battle_id).update(killed=True)  # each victim rolled Dead
        response = self.client.get(f"/api/warbands/{self.owner_warband.id}/heroes/{owner_hero.id}/kill-history/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["taken_out"], 1)
        self.assertEqual(
            kill_lines(response.data),
            [(player_hero.name, None)],
        )

    def test_warband_hireling_kill_history_returns_named_kills_and_counts(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hireling = Hireling.objects.create(
            warband=self.owner_warband,
            name="Johann",
            unit_type="Bounty Hunter",
        )
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Rat Prince",
            unit_type="Black Skaven",
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hireling:{owner_hireling.id}"],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/unit-kill/",
            {
                "killer_unit_key": f"hireling:{owner_hireling.id}",
                "victim_unit_key": f"hero:{player_hero.id}",
                "earned_xp": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)

        Battle.objects.filter(id=battle_id).update(status=Battle.STATUS_ENDED)  # ended battles only (BUG-11)
        BattleKill.objects.filter(battle_id=battle_id).update(killed=True)  # each victim rolled Dead
        response = self.client.get(f"/api/warbands/{self.owner_warband.id}/hirelings/{owner_hireling.id}/kill-history/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["taken_out"], 1)
        self.assertEqual(
            kill_lines(response.data),
            [(player_hero.name, None)],
        )

    def test_warband_henchmen_group_kill_history_aggregates_member_events(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_group = HenchmenGroup.objects.create(
            warband=self.owner_warband,
            name="The Lads",
            unit_type="Youngbloods",
        )
        member_one = Henchman.objects.create(group=owner_group, name="Nails")
        member_two = Henchman.objects.create(group=owner_group, name="Hook", dead=True)
        player_hero_one = Hero.objects.create(
            warband=self.player_warband,
            name="Shade",
            unit_type="Black Skaven",
        )
        player_hero_two = Hero.objects.create(
            warband=self.player_warband,
            name="Whisk",
            unit_type="Night Runner",
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [
                    f"henchman:{member_one.id}",
                    f"henchman:{member_two.id}",
                ],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [
                    f"hero:{player_hero_one.id}",
                    f"hero:{player_hero_two.id}",
                ],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/unit-kill/",
            {
                "killer_unit_key": f"henchman:{member_one.id}",
                "victim_unit_key": f"hero:{player_hero_one.id}",
                "earned_xp": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/unit-kill/",
            {
                "killer_unit_key": f"henchman:{member_two.id}",
                "victim_unit_key": f"hero:{player_hero_two.id}",
                "earned_xp": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)

        Battle.objects.filter(id=battle_id).update(status=Battle.STATUS_ENDED)  # ended battles only (BUG-11)
        BattleKill.objects.filter(battle_id=battle_id).update(killed=True)  # each victim rolled Dead
        response = self.client.get(
            f"/api/warbands/{self.owner_warband.id}/henchmen-groups/{owner_group.id}/kill-history/"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["taken_out"], 2)
        self.assertEqual(  # oldest first, each naming the member who scored it
            kill_lines(response.data),
            [(player_hero_one.name, member_one.id), (player_hero_two.name, member_two.id)],
        )

    def test_warband_kill_history_requires_campaign_membership(self):
        outsider = self._create_user("outsider@example.com", "Outsider")
        hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )

        self.client.force_authenticate(user=outsider)
        response = self.client.get(f"/api/warbands/{self.owner_warband.id}/heroes/{hero.id}/kill-history/")
        self.assertEqual(response.status_code, 404)

    def test_pivotal_moments_are_written_only_when_battle_ends(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Night Claw",
            unit_type="Assassin Adept",
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        kill = {"killer_unit_key": f"hero:{owner_hero.id}", "victim_unit_key": f"hero:{player_hero.id}"}
        self._live(self.owner, battle_id, "unit-kill", kill)
        self._live(self.owner, battle_id, "unit-kill", kill)
        # the kills took the victim out of action already (next step 6)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "ended")  # the End decides the winner

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 2,
                            "xp_earned": 2,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "ended")  # the End decides the winner
        self.assertEqual(PivotalMoment.objects.filter(battle_id=battle_id).count(), 3)  # written at the End

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "unit_results": {
                        f"hero:{player_hero.id}": {
                            "unit_name": player_hero.name,
                            "unit_kind": "hero",
                            "unit_type": player_hero.unit_type,
                            "group_name": "",
                            "out_of_action": True,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "ended")

        self.assertSetEqual(
            set(PivotalMoment.objects.filter(battle_id=battle_id).values_list("kind", flat=True)),
            {"first_blood", "untouched_triumph", "wiped_out"},  # the moments of next step 9, accolades' rules (3 Dec)
        )

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(PivotalMoment.objects.filter(battle_id=battle_id).count(), 3)

    def test_pivotal_moments_include_giant_slayer_when_large_target_is_killed(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Ogre Mage",
            unit_type="Ogre",
            large=True,
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/unit-kill/",
            {
                "killer_unit_key": f"hero:{owner_hero.id}",
                "victim_unit_key": f"hero:{player_hero.id}",
                "earned_xp": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 1,
                            "xp_earned": 2,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "unit_results": {
                        f"hero:{player_hero.id}": {
                            "unit_name": player_hero.name,
                            "unit_kind": "hero",
                            "unit_type": player_hero.unit_type,
                            "group_name": "",
                            "out_of_action": True,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        giant_slayer = PivotalMoment.objects.filter(
            battle_id=battle_id,
            kind="giant_slayer",
        ).first()
        assert giant_slayer is not None
        self.assertEqual(giant_slayer.unit_name, owner_hero.name)
        self.assertIn(player_hero.name, giant_slayer.detail)

    def test_postbattle_leader_death_reassigns_living_leader(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_leader = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
            is_leader=True,
        )
        owner_backup = Hero.objects.create(
            warband=self.owner_warband,
            name="Youngblood",
            unit_type="Youngblood",
        )
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Night Claw",
            unit_type="Assassin Adept",
            is_leader=True,
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [
                    f"hero:{owner_leader.id}",
                    f"hero:{owner_backup.id}",
                ],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.player_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "unit_results": {
                        f"hero:{owner_leader.id}": {
                            "unit_name": owner_leader.name,
                            "unit_kind": "hero",
                            "unit_type": owner_leader.unit_type,
                            "group_name": "",
                            "out_of_action": True,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": True,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        },
                        f"hero:{owner_backup.id}": {
                            "unit_name": owner_backup.name,
                            "unit_kind": "hero",
                            "unit_type": owner_backup.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        },
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        owner_leader.refresh_from_db()
        owner_backup.refresh_from_db()
        self.assertTrue(owner_leader.dead)
        self.assertFalse(owner_leader.is_leader)
        self.assertTrue(owner_backup.is_leader)

    def test_finalizing_battle_removes_used_single_use_items(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Night Claw",
            unit_type="Assassin Adept",
        )
        healing_herbs = Item.objects.create(
            name="Healing Herbs",
            type="Miscellaneous",
            single_use=True,
        )
        sword = Item.objects.create(
            name="Sword",
            type="Weapons",
            single_use=False,
        )
        HeroItem.objects.create(hero=owner_hero, item=healing_herbs)
        HeroItem.objects.create(hero=owner_hero, item=sword)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
                "unit_information_json": {
                    f"hero:{owner_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
                "unit_information_json": {
                    f"hero:{player_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/events/",
            {
                "type": "item_used",
                "payload_json": {
                    "participant_user_id": self.owner.id,
                    "unit_key": f"hero:{owner_hero.id}",
                    "unit_id": owner_hero.id,
                    "unit_type": "hero",
                    "item_id": healing_herbs.id,
                    "item_name": healing_herbs.name,
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "unit_results": {
                        f"hero:{player_hero.id}": {
                            "unit_name": player_hero.name,
                            "unit_kind": "hero",
                            "unit_type": player_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.assertFalse(HeroItem.objects.filter(hero=owner_hero, item=healing_herbs).exists())
        self.assertTrue(HeroItem.objects.filter(hero=owner_hero, item=sword).exists())

    def test_non_creator_cannot_end_active_battle(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.player_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 403)  # decision 4: players finish their own battle
        self.assertEqual(response.data.get("code"), "not_allowed")

    def test_wins_and_losses_count_when_the_battle_ends(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.owner_warband.refresh_from_db()
        self.assertEqual(self.owner_warband.wins, 1)  # the End decided it, so it counts then, once

        for user in (self.owner, self.player):
            self.client.force_authenticate(user=user)
            response = self.client.post(f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/skip-postbattle/")
            self.assertEqual(response.status_code, 200)

        self.owner_warband.refresh_from_db()
        self.player_warband.refresh_from_db()
        self.assertEqual(self.owner_warband.wins, 1)
        self.assertEqual(self.player_warband.losses, 1)

    def test_confirm_postbattle_skips_applying_postbattle_results(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )
        resource = WarbandResource.objects.create(
            warband=self.owner_warband,
            name="Wyrdstone",
            amount=0,
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
                "unit_information_json": {
                    f"hero:{owner_hero.id}": {
                        "kill_count": 1,
                        "out_of_action": True,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/postbattle/",
            {
                "postbattle_json": {
                    "exploration": {
                        "dice_values": [6, 6],
                        "resource_id": resource.id,
                    },
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": True,
                            "kill_count": 1,
                            "xp_earned": 5,
                            "dead": True,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/skip-postbattle/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "ended")  # the End decides the winner

        owner_hero.refresh_from_db()
        self.assertEqual(counted_kills().filter(killer_hero=owner_hero).count(), 0)
        self.assertEqual(float(owner_hero.xp), 0.0)
        self.assertFalse(owner_hero.dead)

        resource.refresh_from_db()
        self.assertEqual(resource.amount, 0)

        owner_participant = BattleParticipant.objects.get(battle_id=battle_id, user=self.owner)
        self.assertEqual(owner_participant.status, BattleParticipant.STATUS_CONFIRMED_POSTBATTLE)
        self.assertEqual(
            owner_participant.postbattle_json,
            {
                "exploration": {
                    "dice_values": [],
                    "resource_id": None,
                },
                "finds": {
                    "gold_crowns": 0,
                    "items": [],
                },
                "upkeep": {
                    "pay_upkeep": True,
                    "entries": {},
                },
                "unit_results": {},
            },
        )
        self.assertFalse(
            WarbandLog.objects.filter(
                warband=self.owner_warband,
                feature="battle",
                entry_type="exploration",  # its result was logged at the End
            ).exists()
        )

    def test_finalize_postbattle_rejects_more_than_ten_exploration_dice(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{owner_hero.id}"],
                "unit_information_json": {
                    f"hero:{owner_hero.id}": {
                        "kill_count": 0,
                        "out_of_action": False,
                        "stats_override": {},
                    }
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {
                        "dice_values": [1, 2, 3, 4, 5, 6, 1, 2, 3, 4, 5],
                        "resource_id": None,
                    },
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.data.get("detail"),
            "postbattle exploration dice_values must contain at most 10 entries",
        )

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.player_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["winner_warband_ids_json"], [self.owner_warband.id])

    def test_cancel_all_moves_battle_to_canceled(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/cancel/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "canceled")  # one player left (BUG-45)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/cancel/",
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["detail"], "Battle is already canceled")

    def test_creator_can_cancel_battle_while_inviting(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/cancel-battle/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "canceled")
        participant_statuses = {entry["user"]["id"]: entry["status"] for entry in response.data["participants"]}
        self.assertEqual(participant_statuses[self.owner.id], "canceled_prebattle")
        self.assertEqual(participant_statuses[self.player.id], "canceled_prebattle")

    def test_creator_can_cancel_battle_while_active(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/cancel-battle/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "canceled")

    def test_campaign_owner_can_view_all_active_battles(self):
        normal_battle = self._create_battle(scenario="Owner Session")

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/report-result/",
            {
                "scenario": "Filed Result",
                "battle_date": "2026-03-10",
                "participant_user_ids": [self.player.id],
                "winner_warband_ids": [self.owner_warband.id],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        reported_battle_id = response.data["battle"]["id"]

        response = self.client.get(f"/api/campaigns/{self.campaign.id}/active-battles/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [entry["battle"]["id"] for entry in response.data],
            [reported_battle_id, normal_battle["battle"]["id"]],
        )
        self.assertEqual(response.data[0]["battle"]["status"], "reported_result_pending")
        self.assertEqual(response.data[1]["battle"]["status"], "inviting")

    def test_campaign_owner_can_cancel_active_battle_they_did_not_create(self):
        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/",
            {
                "participant_user_ids": [self.player.id, self.third.id],
                "scenario": "Player Session",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        battle_id = response.data["battle"]["id"]

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/active-battles/{battle_id}/cancel/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "canceled")
        participant_statuses = {entry["user"]["id"]: entry["status"] for entry in response.data["participants"]}
        self.assertEqual(participant_statuses[self.player.id], "canceled_prebattle")
        self.assertEqual(participant_statuses[self.third.id], "canceled_prebattle")

    def test_campaign_owner_can_cancel_reported_result_request(self):
        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/report-result/",
            {
                "scenario": "Player Result",
                "battle_date": "2026-03-11",
                "participant_user_ids": [self.third.id],
                "winner_warband_ids": [self.player_warband.id],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        battle_id = response.data["battle"]["id"]

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/active-battles/{battle_id}/cancel/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "canceled")
        participant_statuses = {entry["user"]["id"]: entry["status"] for entry in response.data["participants"]}
        self.assertEqual(participant_statuses[self.player.id], "reported_result_declined")
        self.assertEqual(participant_statuses[self.third.id], "reported_result_declined")

    def test_non_owner_cannot_manage_campaign_active_battles(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.player)
        response = self.client.get(f"/api/campaigns/{self.campaign.id}/active-battles/")
        self.assertEqual(response.status_code, 403)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/active-battles/{battle_id}/cancel/",
            format="json",
        )
        self.assertEqual(response.status_code, 403)

    def test_non_creator_cannot_cancel_battle(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/cancel-battle/",
            format="json",
        )
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.data.get("detail"), "Only the battle creator can cancel this battle")

    def test_non_creator_can_start_battle(self):  # decision 4: any participant starts
        data = self._create_battle()
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/ready/",
            {"ready": True},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/ready/",
            {"ready": True},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/start/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "active")

    def test_state_since_event_id_returns_incremental_events(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        initial_last_event_id = data["events"][-1]["id"]

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/ready/",
            {"ready": True},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/ready/",
            {"ready": True},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/start/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.get(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/state/?sinceEventId={initial_last_event_id}"
        )
        self.assertEqual(response.status_code, 200)
        event_types = [event["type"] for event in response.data["events"]]
        self.assertIn("battle_started", event_types)

    def test_config_persists_selected_units_and_overrides(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": ["hero:1", "henchman:2"],
                "declared_rating": 123,
                "unit_information_json": {
                    "hero:1": {
                        "stats_override": {"weapon_skill": 5, "armour_save": "6+"},
                        "notes": "Charge the flank.",
                        "out_of_action": False,
                        "kill_count": 0,
                    },
                },
                "custom_units_json": [
                    {
                        "key": "custom:test-1",
                        "name": "Summoned Wolf",
                        "unit_type": "Beast",
                        "rating": 12,
                        "stats": {
                            "movement": 6,
                            "weapon_skill": 3,
                            "ballistic_skill": 0,
                            "strength": 4,
                            "toughness": 3,
                            "wounds": 1,
                            "initiative": 4,
                            "attacks": 1,
                            "leadership": 5,
                            "armour_save": "-",
                        },
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        owner_participant = next(
            entry for entry in response.data["participants"] if entry["user"]["id"] == self.owner.id
        )
        self.assertEqual(owner_participant["selected_unit_keys_json"], ["hero:1", "henchman:2"])
        self.assertEqual(owner_participant["declared_rating"], 123)
        self.assertEqual(
            owner_participant["unit_information_json"]["hero:1"]["stats_override"]["armour_save"],
            "6+",
        )
        self.assertEqual(
            owner_participant["unit_information_json"]["hero:1"]["notes"],
            "Charge the flank.",
        )
        self.assertNotIn("battle_notes", owner_participant)  # his alone; the payload answers `your_notes`
        self.assertEqual(owner_participant["custom_units_json"][0]["name"], "Summoned Wolf")
        self.assertEqual(owner_participant["custom_units_json"][0]["rating"], 12)

    def test_state_view_shapes_participants_for_prebattle_active_and_postbattle(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {"declared_rating": 123, "battle_notes": "Hold the center."},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.get(f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/state/?view=prebattle")
        self.assertEqual(response.status_code, 200)
        prebattle_participant = next(
            entry for entry in response.data["participants"] if entry["user"]["id"] == self.owner.id
        )
        self.assertEqual(prebattle_participant["declared_rating"], 123)
        self.assertEqual(response.data["your_notes"], "Hold the center.")
        self.assertNotIn("battle_notes", prebattle_participant)
        self.assertNotIn("postbattle_json", prebattle_participant)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/ready/",
            {"ready": True},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/ready/",
            {"ready": True},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/start/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.get(f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/state/?view=active")
        self.assertEqual(response.status_code, 200)
        active_participant = next(
            entry for entry in response.data["participants"] if entry["user"]["id"] == self.owner.id
        )
        self.assertEqual(response.data["your_notes"], "Hold the center.")
        self.assertNotIn("battle_notes", active_participant)
        self.assertNotIn("declared_rating", active_participant)
        self.assertNotIn("postbattle_json", active_participant)
        self.assertNotIn("invited_at", active_participant)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.get(f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/state/?view=postbattle")
        self.assertEqual(response.status_code, 200)
        postbattle_participant = next(
            entry for entry in response.data["participants"] if entry["user"]["id"] == self.owner.id
        )
        self.assertIn("postbattle_json", postbattle_participant)
        self.assertNotIn("declared_rating", postbattle_participant)

    def test_state_rejects_invalid_view(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.owner)
        response = self.client.get(f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/state/?view=nope")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["detail"], "Invalid view")

    def test_battle_rosters_endpoint_returns_lightweight_participant_rosters(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
            movement=4,
            weapon_skill=4,
            ballistic_skill=4,
            strength=4,
            toughness=3,
            wounds=2,
            initiative=4,
            attacks=1,
            leadership=8,
        )
        owner_hireling = Hireling.objects.create(
            warband=self.owner_warband,
            name="Ogre Bodyguard",
            unit_type="Ogre",
            movement=6,
            weapon_skill=3,
            ballistic_skill=0,
            strength=4,
            toughness=4,
            wounds=3,
            initiative=2,
            attacks=3,
            leadership=7,
            upkeep_fee=make_fee(gold=30),
        )
        owner_group = HenchmenGroup.objects.create(
            warband=self.owner_warband,
            name="Marksmen",
            unit_type="Marksman",
            movement=4,
            weapon_skill=2,
            ballistic_skill=3,
            strength=3,
            toughness=3,
            wounds=1,
            initiative=3,
            attacks=1,
            leadership=6,
        )
        Henchman.objects.create(group=owner_group, name="Marksman A")
        item = Item.objects.create(name="Healing Herbs", type="miscellaneous", single_use=True)
        HeroItem.objects.create(hero=owner_hero, item=item)
        HirelingItem.objects.create(hireling=owner_hireling, item=item)
        HenchmenGroupItem.objects.create(henchmen_group=owner_group, item=item)

        self.client.force_authenticate(user=self.owner)
        response = self.client.get(f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/rosters/")
        self.assertEqual(response.status_code, 200)

        owner_roster = response.data[str(self.owner.id)]
        self.assertEqual(len(owner_roster["heroes"]), 1)
        self.assertEqual(len(owner_roster["hirelings"]), 1)
        self.assertEqual(len(owner_roster["henchmenGroups"]), 1)

        hero_entry = owner_roster["heroes"][0]
        self.assertEqual(hero_entry["key"], f"hero:{owner_hero.id}")
        self.assertEqual(hero_entry["displayName"], owner_hero.name)
        self.assertEqual(hero_entry["items"][0]["name"], "Healing Herbs")
        self.assertEqual(hero_entry["items"][0]["count"], 1)
        self.assertTrue(hero_entry["items"][0]["singleUse"])
        self.assertEqual(hero_entry["singleUseItems"][0]["quantity"], 1)
        self.assertNotIn("race", hero_entry)
        self.assertNotIn("xp", hero_entry)

        hireling_entry = owner_roster["hirelings"][0]
        self.assertEqual(hireling_entry["upkeepFee"]["gold"], 30)
        self.assertEqual(hireling_entry["items"][0]["name"], "Healing Herbs")

        henchmen_group_entry = owner_roster["henchmenGroups"][0]
        self.assertEqual(henchmen_group_entry["name"], owner_group.name)
        self.assertEqual(len(henchmen_group_entry["members"]), 1)
        self.assertEqual(henchmen_group_entry["members"][0]["items"][0]["name"], "Healing Herbs")

    def test_battle_rosters_give_every_player_the_other_warbands_whole(self):
        """Another warband's units show everything yours do (William, 12 Nov 2026), so the read trims nothing
        per viewer: both players get the same entry, profile, gear and rules included."""
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        hero = Hero.objects.create(
            warband=self.owner_warband, name="Captain Wolf", unit_type="Captain", wounds=2, leadership=8
        )
        item = Item.objects.create(name="Elven Cloak", type="miscellaneous")
        HeroItem.objects.create(hero=hero, item=item)
        special = Special.objects.create(name="Fear", type="Psychology")
        HeroSpecial.objects.create(hero=hero, special=special)

        url = f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/rosters/"
        self.client.force_authenticate(user=self.owner)
        mine = self.client.get(url)
        self.client.force_authenticate(user=self.player)
        theirs = self.client.get(url)

        self.assertEqual(theirs.status_code, 200)
        entry = theirs.data[str(self.owner.id)]["heroes"][0]
        self.assertEqual(entry, mine.data[str(self.owner.id)]["heroes"][0])
        self.assertEqual(entry["stats"]["leadership"], 8)
        self.assertEqual(entry["items"][0]["name"], "Elven Cloak")
        self.assertEqual([rule["name"] for rule in entry["specials"]], ["Fear"])

    def test_config_persists_battle_notes(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "battle_notes": "Focus the flank and protect wyrdstone.",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.assertEqual(response.data["your_notes"], "Focus the flank and protect wyrdstone.")
        self.assertTrue(all("battle_notes" not in entry for entry in response.data["participants"]))

        owner_db = BattleParticipant.objects.get(battle_id=battle_id, user=self.owner)
        self.assertEqual(owner_db.battle_notes, "Focus the flank and protect wyrdstone.")

    def test_config_accepts_battle_notes_in_active_and_postbattle(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "battle_notes": "Active note",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {
                "winner_warband_ids": [self.owner_warband.id],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "ended")  # the End decides the winner

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "battle_notes": "Postbattle note",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.assertEqual(response.data["your_notes"], "Postbattle note")

        owner_db = BattleParticipant.objects.get(battle_id=battle_id, user=self.owner)
        self.assertEqual(owner_db.battle_notes, "Postbattle note")

    def test_config_battle_notes_only_updates_authenticated_participant(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "battle_notes": "Owner note",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "battle_notes": "Player note",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        owner_db = BattleParticipant.objects.get(battle_id=battle_id, user=self.owner)
        player_db = BattleParticipant.objects.get(battle_id=battle_id, user=self.player)
        self.assertEqual(owner_db.battle_notes, "Owner note")
        self.assertEqual(player_db.battle_notes, "Player note")

    def test_config_accepts_current_wounds_without_affecting_stats_override(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": ["henchman:2"],
                "unit_information_json": {
                    "henchman:2": {
                        "stats_override": {},
                        "current_wounds": 0,
                        "out_of_action": False,
                        "kill_count": 0,
                    }
                },
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        owner_participant = next(
            entry for entry in response.data["participants"] if entry["user"]["id"] == self.owner.id
        )
        self.assertEqual(owner_participant["unit_information_json"]["henchman:2"]["current_wounds"], 0)
        self.assertEqual(owner_participant["unit_information_json"]["henchman:2"]["stats_override"], {})

    def test_finalize_postbattle_applies_unit_stat_overrides(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
            movement=4,
            weapon_skill=4,
            strength=3,
            armour_save=5,
        )
        owner_hireling = Hireling.objects.create(
            warband=self.owner_warband,
            name="Ogre Bodyguard",
            unit_type="Ogre",
            movement=6,
            weapon_skill=3,
            strength=4,
            armour_save=None,
        )
        owner_group = HenchmenGroup.objects.create(
            warband=self.owner_warband,
            name="Marksmen",
            unit_type="Marksman",
            movement=4,
            weapon_skill=2,
            strength=3,
            armour_save=6,
        )
        owner_henchman_one = Henchman.objects.create(group=owner_group, name="Marksman A")
        owner_henchman_two = Henchman.objects.create(group=owner_group, name="Marksman B")
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Night Claw",
            unit_type="Assassin Adept",
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [
                    f"hero:{owner_hero.id}",
                    f"hireling:{owner_hireling.id}",
                    f"henchman:{owner_henchman_one.id}",
                    f"henchman:{owner_henchman_two.id}",
                ],
                "unit_information_json": {
                    f"hero:{owner_hero.id}": {
                        "stats_override": {"weapon_skill": 5, "strength": 4, "armour_save": "4+"},
                        "out_of_action": False,
                        "kill_count": 0,
                    },
                    f"hireling:{owner_hireling.id}": {
                        "stats_override": {"movement": 5, "armour_save": "6"},
                        "out_of_action": False,
                        "kill_count": 0,
                    },
                    f"henchman:{owner_henchman_one.id}": {
                        "stats_override": {"weapon_skill": 3, "armour_save": "-"},
                        "out_of_action": False,
                        "kill_count": 0,
                    },
                    f"henchman:{owner_henchman_two.id}": {
                        "stats_override": {"weapon_skill": 3, "armour_save": "-"},
                        "out_of_action": False,
                        "kill_count": 0,
                    },
                },
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
                "unit_information_json": {
                    f"hero:{player_hero.id}": {
                        "stats_override": {},
                        "out_of_action": False,
                        "kill_count": 0,
                    }
                },
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "ended")  # the End decides the winner

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "keep_stats": True,  # battle stat changes are kept only when ticked (decision 6)
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        },
                        f"hireling:{owner_hireling.id}": {
                            "unit_name": owner_hireling.name,
                            "unit_kind": "hireling",
                            "unit_type": owner_hireling.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "keep_stats": True,  # battle stat changes are kept only when ticked (decision 6)
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        },
                        f"henchman:{owner_henchman_one.id}": {
                            "unit_name": owner_henchman_one.name,
                            "unit_kind": "henchman",
                            "unit_type": owner_group.unit_type,
                            "group_name": owner_group.name,
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "keep_stats": True,  # battle stat changes are kept only when ticked (decision 6)
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        },
                        f"henchman:{owner_henchman_two.id}": {
                            "unit_name": owner_henchman_two.name,
                            "unit_kind": "henchman",
                            "unit_type": owner_group.unit_type,
                            "group_name": owner_group.name,
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "keep_stats": True,  # battle stat changes are kept only when ticked (decision 6)
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        },
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "unit_results": {
                        f"hero:{player_hero.id}": {
                            "unit_name": player_hero.name,
                            "unit_kind": "hero",
                            "unit_type": player_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "ended")

        owner_hero.refresh_from_db()
        self.assertEqual(owner_hero.weapon_skill, 5)
        self.assertEqual(owner_hero.strength, 4)
        self.assertEqual(owner_hero.armour_save, 4)

        owner_hireling.refresh_from_db()
        self.assertEqual(owner_hireling.movement, 5)
        self.assertEqual(owner_hireling.armour_save, 6)

        owner_group.refresh_from_db()
        self.assertEqual(owner_group.weapon_skill, 3)
        self.assertIsNone(owner_group.armour_save)

    def test_finalize_postbattle_skips_xp_for_units_with_no_level_ups(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)

        owner_hero = Hero.objects.create(
            warband=self.owner_warband,
            name="Captain Wolf",
            unit_type="Captain",
            xp=0,
            level_up=0,
        )
        owner_hireling = Hireling.objects.create(
            warband=self.owner_warband,
            name="Ogre Bodyguard",
            unit_type="Ogre",
            xp=4,
            level_up=1,
            no_level_ups=True,
        )
        owner_group = HenchmenGroup.objects.create(
            warband=self.owner_warband,
            name="Marksmen",
            unit_type="Marksman",
            xp=4,
            level_up=1,
            no_level_ups=True,
        )
        owner_henchman_one = Henchman.objects.create(group=owner_group, name="Marksman A")
        owner_henchman_two = Henchman.objects.create(group=owner_group, name="Marksman B")
        player_hero = Hero.objects.create(
            warband=self.player_warband,
            name="Night Claw",
            unit_type="Assassin Adept",
        )

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [
                    f"hero:{owner_hero.id}",
                    f"hireling:{owner_hireling.id}",
                    f"henchman:{owner_henchman_one.id}",
                    f"henchman:{owner_henchman_two.id}",
                ],
                "unit_information_json": {
                    f"hero:{owner_hero.id}": {
                        "stats_override": {},
                        "out_of_action": False,
                        "kill_count": 0,
                    },
                    f"hireling:{owner_hireling.id}": {
                        "stats_override": {},
                        "out_of_action": False,
                        "kill_count": 0,
                    },
                    f"henchman:{owner_henchman_one.id}": {
                        "stats_override": {},
                        "out_of_action": False,
                        "kill_count": 0,
                    },
                    f"henchman:{owner_henchman_two.id}": {
                        "stats_override": {},
                        "out_of_action": False,
                        "kill_count": 0,
                    },
                },
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [f"hero:{player_hero.id}"],
                "unit_information_json": {
                    f"hero:{player_hero.id}": {
                        "stats_override": {},
                        "out_of_action": False,
                        "kill_count": 0,
                    }
                },
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finish/",
            {"winner_warband_ids": [self.owner_warband.id]},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "unit_results": {
                        f"hero:{owner_hero.id}": {
                            "unit_name": owner_hero.name,
                            "unit_kind": "hero",
                            "unit_type": owner_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 2,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        },
                        f"hireling:{owner_hireling.id}": {
                            "unit_name": owner_hireling.name,
                            "unit_kind": "hireling",
                            "unit_type": owner_hireling.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 3,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        },
                        f"henchman:{owner_henchman_one.id}": {
                            "unit_name": owner_henchman_one.name,
                            "unit_kind": "henchman",
                            "unit_type": owner_group.unit_type,
                            "group_name": owner_group.name,
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 3,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        },
                        f"henchman:{owner_henchman_two.id}": {
                            "unit_name": owner_henchman_two.name,
                            "unit_kind": "henchman",
                            "unit_type": owner_group.unit_type,
                            "group_name": owner_group.name,
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 3,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        },
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/finalize-postbattle/",
            {
                "postbattle_json": {
                    "exploration": {"dice_values": [], "resource_id": None},
                    "unit_results": {
                        f"hero:{player_hero.id}": {
                            "unit_name": player_hero.name,
                            "unit_kind": "hero",
                            "unit_type": player_hero.unit_type,
                            "group_name": "",
                            "out_of_action": False,
                            "kill_count": 0,
                            "xp_earned": 1,
                            "dead": False,
                            "special_ids": [],
                            "serious_injury_rolls": [],
                        }
                    },
                }
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        owner_hero.refresh_from_db()
        owner_hireling.refresh_from_db()
        owner_group.refresh_from_db()
        self.assertEqual(owner_hero.xp, 2)
        self.assertEqual(owner_hero.level_up, 1)
        self.assertEqual(owner_hireling.xp, 4)
        self.assertEqual(owner_hireling.level_up, 1)
        self.assertEqual(owner_group.xp, 4)
        self.assertEqual(owner_group.level_up, 1)

    def test_item_used_allowed_in_prebattle(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "prebattle")

        herbs = Item.objects.create(name="Healing Herbs", type="Misc", single_use=True)
        hero = Hero.objects.create(warband=self.owner_warband, name="Captain Wolf", unit_type="Captain")
        HeroItem.objects.create(hero=hero, item=herbs, cost=10)
        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/events/",
            {
                "type": "item_used",
                "payload_json": {
                    "unit_key": f"hero:{hero.id}",
                    "item_id": herbs.id,
                    "item_name": "Healing Herbs",
                },
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["events"][0]["type"], "item_used")

    def test_unit_ooa_and_kill_endpoints_update_unit_information(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)
        wolf, claw = self._kill_pair()  # kills need real units (next step 9)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [wolf],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [claw],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/unit-ooa/",
            {"unit_key": wolf, "out_of_action": True},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["events"][0]["type"], "unit_ooa_set")
        owner_participant = next(
            entry for entry in response.data["participants"] if entry["user"]["id"] == self.owner.id
        )
        self.assertTrue(owner_participant["unit_information_json"][wolf]["out_of_action"])

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/unit-kill/",
            {
                "killer_unit_key": wolf,
                "victim_unit_key": claw,
                "earned_xp": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["detail"], "Cannot record kills for a unit that is out of action")

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/unit-ooa/",
            {"unit_key": wolf, "out_of_action": False},
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["events"][0]["type"], "unit_ooa_unset")

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/unit-kill/",
            {
                "killer_unit_key": wolf,
                "victim_unit_key": claw,
                "earned_xp": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["events"][0]["type"], "unit_kill_recorded")
        owner_participant = next(
            entry for entry in response.data["participants"] if entry["user"]["id"] == self.owner.id
        )
        self.assertEqual(owner_participant["unit_information_json"][wolf]["kill_count"], 1)

    def test_unit_kill_allows_custom_victim_name(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)
        wolf, claw = self._kill_pair()  # kills need real units (next step 9)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [wolf],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/unit-kill/",
            {
                "killer_unit_key": wolf,
                "victim_name": "Ghoul",
                "notes": "Knocked from a rooftop.",
                "earned_xp": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["events"][0]["type"], "unit_kill_recorded")
        self.assertEqual(response.data["events"][0]["payload_json"]["victim"]["name"], "Ghoul")
        self.assertEqual(
            response.data["events"][0]["payload_json"]["notes"],
            "Knocked from a rooftop.",
        )

        owner_participant = next(
            entry for entry in response.data["participants"] if entry["user"]["id"] == self.owner.id
        )
        self.assertEqual(owner_participant["unit_information_json"][wolf]["kill_count"], 1)

    def test_unit_kill_requires_victim_unit_key_or_name(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)
        wolf, claw = self._kill_pair()  # kills need real units (next step 9)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [wolf],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/unit-kill/",
            {
                "killer_unit_key": wolf,
                "earned_xp": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(
            response.data["detail"],
            "Either victim_unit_key, victim_neutral_key or victim_name is required",
        )

    def test_active_config_stat_updates_preserve_live_unit_state(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]
        self._ready_both_and_start(battle_id)
        wolf, claw = self._kill_pair()  # kills need real units (next step 9)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [wolf],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/unit-kill/",
            {
                "killer_unit_key": wolf,
                "victim_name": "Ghoul",
                "earned_xp": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/unit-ooa/",
            {"unit_key": wolf, "out_of_action": True},
            format="json",
        )
        self.assertEqual(response.status_code, 201)

        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": [wolf],
                "unit_information_json": {
                    wolf: {
                        "stats_override": {
                            "wounds": 2,
                            "strength": 4,
                        },
                        "out_of_action": True,
                        "kill_count": 1,
                    }
                },
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        owner_participant = next(
            entry for entry in response.data["participants"] if entry["user"]["id"] == self.owner.id
        )
        self.assertTrue(owner_participant["unit_information_json"][wolf]["out_of_action"])
        self.assertEqual(owner_participant["unit_information_json"][wolf]["kill_count"], 1)
        self.assertEqual(owner_participant["unit_information_json"][wolf]["stats_override"]["wounds"], 2)
        self.assertEqual(owner_participant["unit_information_json"][wolf]["stats_override"]["strength"], 4)

    def test_selected_unit_keys_persist_into_active_state(self):
        data = self._create_battle()
        battle_id = data["battle"]["id"]

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/join/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": ["hero:1"],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/config/",
            {
                "selected_unit_keys_json": ["hero:2"],
                "custom_units_json": [],
            },
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/ready/",
            {"ready": True},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.player)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/ready/",
            {"ready": True},
            format="json",
        )
        self.assertEqual(response.status_code, 200)

        self.client.force_authenticate(user=self.owner)
        response = self.client.post(
            f"/api/campaigns/{self.campaign.id}/battles/{battle_id}/start/",
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["battle"]["status"], "active")

        owner_participant = next(
            entry for entry in response.data["participants"] if entry["user"]["id"] == self.owner.id
        )
        player_participant = next(
            entry for entry in response.data["participants"] if entry["user"]["id"] == self.player.id
        )
        self.assertEqual(owner_participant["selected_unit_keys_json"], ["hero:1"])
        self.assertEqual(player_participant["selected_unit_keys_json"], ["hero:2"])
