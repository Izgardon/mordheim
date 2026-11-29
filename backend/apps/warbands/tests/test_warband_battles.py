"""A warband's Battles tab (William, 29 Nov 2026: "a new Battles tab in warband page that just show your battles, ...
your own battle notes/unit notes from battles can live here"): `warbands/<id>/battles/` lists every ended battle of
its record for any member, and `warbands/<id>/battles/<battle>/` opens one with the notes written on its units, for
whoever may edit the warband, and the battle notes, for its player alone. Each in a fixed number of queries."""

from datetime import timedelta
from typing import Any

from django.utils import timezone

from apps.battles.models import Battle, BattleParticipant
from apps.core.testing import count_get_queries
from apps.warbands.models import Warband

from .roster_support import RosterTestCase

ROSTER = {
    "heroes": [{"key": "hero:1", "displayName": "Aldric", "unitType": "Captain"}],
    "henchmenGroups": [
        {"name": "Black Knives", "unitType": "Warrior", "members": [{"key": "henchman:4", "displayName": "Hans"}]}
    ],
    "hirelings": [{"key": "hireling:9", "displayName": "Grukk", "unitType": "Ogre Bodyguard"}],
}
INFORMATION = {
    "hireling:9": {"notes": "Hit the gate", "stats_override": {}},
    "henchman:4": {"notes": "  Held the bridge  "},
    "hero:1": {"notes": "Wounded twice"},
    "hero:2": {"notes": ""},  # nothing written: left out
    "custom:1": {"notes": "Cut the rope"},
}


class WarbandBattlesTestCase(RosterTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.third = Warband.objects.create(campaign=self.campaign, user=self.outsider, name="Beasts")

    def battle(self, *, winners: list[Warband], days: int = 0, others: tuple[Warband, ...] = (), **fields: Any):
        battle = Battle.objects.create(
            campaign=self.campaign,
            created_by_user=self.player,
            scenario=fields.pop("scenario", "Bridge"),
            status=fields.pop("status", Battle.STATUS_ENDED),
            ended_at=timezone.now() - timedelta(days=days),
            winner_warband_ids_json=[warband.id for warband in winners],
            **fields,
        )
        for warband in (self.warband, self.rival, *others):
            BattleParticipant.objects.create(
                battle=battle,
                user=warband.user,
                warband=warband,
                roster_json=ROSTER if warband == self.warband else {},
                custom_units_json=[{"key": "custom:1", "name": "Sellsword"}] if warband == self.warband else [],
                unit_information_json=INFORMATION if warband == self.warband else {"hero:7": {"notes": "Theirs"}},
                battle_notes="Watch the flank" if warband == self.warband else "Rats' plan",
            )
        return battle


class WarbandBattlesListTests(WarbandBattlesTestCase):
    url: str

    def setUp(self) -> None:
        super().setUp()
        self.url = f"/api/warbands/{self.warband.id}/battles/"

    def test_lists_every_ended_battle_newest_first_with_its_result(self):
        old = [self.battle(winners=[self.rival], days=day + 2) for day in range(11)]
        won = self.battle(winners=[self.warband], days=1, number=12, scenario="Street Fight")
        self.battle(winners=[], status=Battle.STATUS_PREBATTLE)  # not over

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200, response.data)
        battles = response.data["battles"]
        self.assertEqual([row["id"] for row in battles], [won.id, *(battle.id for battle in old)])  # no ten-battle cap
        self.assertEqual((battles[0]["number"], battles[0]["scenario"], battles[0]["result"]), (12, "Street Fight", "won"))  # fmt: skip
        self.assertEqual(battles[0]["opponents"], [{"id": self.rival.id, "name": "Rats", "won": False}])
        self.assertTrue(response.data["can_read_notes"])
        self.assertNotIn("Watch the flank", str(response.data))

    def test_any_member_reads_it_but_only_an_editor_may_read_notes(self):
        self.client.force_authenticate(user=self.viewer)
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["can_read_notes"])

        self.client.force_authenticate(user=self.manager)
        self.assertTrue(self.client.get(self.url).data["can_read_notes"])

        self.client.force_authenticate(user=self.outsider)
        self.assertEqual(self.client.get(self.url).status_code, 404)

    def test_reads_in_a_fixed_number_of_queries(self):
        self.battle(winners=[self.warband])
        few = count_get_queries(self.client, self.url)
        for day in range(5):
            self.battle(winners=[self.rival], others=(self.third,), days=day + 1)

        self.assertEqual(count_get_queries(self.client, self.url), few)


class WarbandBattleTests(WarbandBattlesTestCase):
    def url(self, battle: Battle) -> str:
        return f"/api/warbands/{self.warband.id}/battles/{battle.id}/"

    def test_carries_its_unit_notes_by_name_in_roster_order_and_its_players_notes(self):
        battle = self.battle(winners=[self.warband], others=(self.third,), number=3)

        response = self.client.get(self.url(battle))

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual((response.data["number"], response.data["result"]), (3, "won"))
        self.assertEqual([row["name"] for row in response.data["opponents"]], ["Rats", "Beasts"])
        self.assertEqual(response.data["battle_notes"], "Watch the flank")
        self.assertEqual(
            response.data["unit_notes"],
            [
                {"key": "hero:1", "name": "Aldric", "notes": "Wounded twice"},
                # a group's note is the group's, whichever member keeps it
                {"key": "henchman:4", "name": "Black Knives", "notes": "Held the bridge"},
                {"key": "hireling:9", "name": "Grukk", "notes": "Hit the gate"},
                {"key": "custom:1", "name": "Sellsword", "notes": "Cut the rope"},
            ],
        )
        self.assertNotIn("Theirs", str(response.data))
        self.assertNotIn("Rats' plan", str(response.data))

    def test_an_editor_reads_the_unit_notes_and_never_the_players_battle_notes(self):
        battle = self.battle(winners=[])
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.url(battle))

        self.assertEqual(response.status_code, 200)
        self.assertIsNone(response.data["battle_notes"])
        self.assertEqual(len(response.data["unit_notes"]), 4)

    def test_another_member_reads_no_notes_at_all(self):
        battle = self.battle(winners=[])
        self.client.force_authenticate(user=self.viewer)  # the rival's player: a member, not an editor

        self.assertEqual(self.client.get(self.url(battle)).status_code, 403)

    def test_a_battle_not_its_own_not_over_or_taken_off_the_record_is_not_found(self):
        elsewhere = Battle.objects.create(
            campaign=self.campaign, created_by_user=self.player, scenario="Ambush", status=Battle.STATUS_ENDED
        )
        open_battle = self.battle(winners=[], status=Battle.STATUS_PREBATTLE)
        removed = self.battle(winners=[])
        BattleParticipant.objects.filter(battle=removed, warband=self.warband).update(removed_from_record=True)

        for battle in (elsewhere, open_battle, removed):
            self.assertEqual(self.client.get(self.url(battle)).status_code, 404, battle)

    def test_reads_in_a_fixed_number_of_queries(self):
        battle = self.battle(winners=[self.warband])
        few = count_get_queries(self.client, self.url(battle))
        crowded = self.battle(winners=[self.warband], others=(self.third,))

        self.assertEqual(count_get_queries(self.client, self.url(crowded)), few)
        with self.assertNumQueries(4):  # the warband, the membership, its participant row and the battle, the others
            self.client.get(self.url(battle))
