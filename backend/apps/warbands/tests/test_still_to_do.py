"""The After the battle card's Still to do (William, 1 Dec 2026: "i like the injuries in a still to do with checkbox, it
should cover the d100 results as well").

GET warbands/<id>/battles/<battle>/still-to-do/ lists each serious injury result of the warband's post battle that the
app leaves to the player, once the Injuries step is locked in, D66 and D100 alike; POST `{key, done}` ticks one, kept
with the post battle so every device and member reads it.
"""

from typing import Any

from apps.battles.models import BattleParticipant
from apps.battles.services.injuries import describe_roll
from apps.battles.services.postbattle.finalise import save_camp

from .roster_support import RosterTestCase


def _roll(roll_type: str, *rolls: int, **extra: Any) -> dict[str, Any]:
    return {"roll_type": roll_type, "rolls": list(rolls), **describe_roll(roll_type, list(rolls)), **extra}


def _result(name: str, *rolls: dict[str, Any]) -> dict[str, Any]:
    return {"unit_name": name, "unit_kind": "hero", "serious_injury_rolls": list(rolls)}


RESULTS = {
    "hero:1": _result("Mad Max", _roll("d66", 2, 4)),  # Madness, its D6 never rolled
    "hero:2": _result("Lucky Lena", _roll("d66", 4, 1)),  # Full Recovery: nothing left
    "hero:3": _result("Shaky Sven", _roll("d100", 33)),  # D100 Big City Shakes: -1 Leadership, applied
    "hero:4": _result("Pit Paul", _roll("d100", 93)),  # D100 Sold to the Pits
    "hero:5": _result("Armless Arne", _roll("d66", 2, 3)),  # Arm Wound: its missed game counted, the D6 left
    "hero:6": _result("Deep Dieter", _roll("d66", 3, 5)),  # Deep Wound: its missed games are all of it
    "hero:7": _result("Taken Tom", _roll("d66", 6, 1)),  # Captured
    "hero:8": _result("Rerolled Rolf", _roll("d66", 5, 6), _roll("d66", 4, 4)),  # only the last roll counts
    "hero:10": _result("Robbed Rudi", _roll("d66", 3, 6)),  # Robbed: the app takes his items
    "hero:11": _result("Lucky Luke", _roll("d66", 6, 6)),  # Survives Against the Odds: the app gives his XP
    "hero:12": _result("Calm Carl", _roll("d66", 2, 4, madness={"rolls": [5], "special": "Frenzy"})),
    "hero:9": _result("Odds Otto", _roll("d100", 98)),  # Really Survives Against the Odds: +2 XP, applied
    "hero:13": _result("Bitter Bert", _roll("d100", 79)),  # D100 Bitter Enmity
}


class StillToDoTests(RosterTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.battle = self.make_battle()
        self.participant = BattleParticipant.objects.create(
            battle=self.battle,
            user=self.player,
            warband=self.warband,
            postbattle_json={"unit_results": RESULTS, "aftermath": {"applied": ["injuries"]}},
        )
        self.url = f"/api/warbands/{self.warband.id}/battles/{self.battle.id}/still-to-do/"

    def _rows(self, user: Any) -> list[dict[str, Any]]:
        self.client.force_authenticate(user=user)
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200, response.data)
        rows: list[dict[str, Any]] = response.data["rows"]
        return rows

    def test_lists_what_each_result_leaves_to_the_player_on_both_tables(self):
        rows = self._rows(self.player)

        self.assertEqual(
            [(row["key"], row["unit"], row["result"], row["done"]) for row in rows],
            [
                ("hero:1", "Mad Max", "Madness", False),
                ("hero:4", "Pit Paul", "Sold to the Pits", False),
                ("hero:5", "Armless Arne", "Arm Wound", False),
                ("hero:7", "Taken Tom", "Captured", False),
                ("hero:13", "Bitter Bert", "Bitter Enmity", False),
            ],
        )
        left = {row["result"]: row["left"] for row in rows}
        self.assertEqual(left["Madness"], "Roll a D6: on 1-3 he has Stupidity, on 4-6 Frenzy, from now on.")
        self.assertIn("on a 1 his arm is amputated", left["Arm Wound"])
        self.assertIn("ransom", left["Captured"])

    def test_nothing_until_the_injuries_are_locked_in(self):
        self.participant.postbattle_json = {"unit_results": RESULTS}
        self.participant.save()

        self.assertEqual(self._rows(self.player), [])

    def test_a_tick_is_kept_for_every_member_and_comes_off_again(self):
        self.client.force_authenticate(user=self.player)
        answer = self.client.post(self.url, {"key": "hero:1", "done": True}, format="json")

        self.assertEqual(answer.status_code, 200, answer.data)
        self.assertEqual([row["key"] for row in answer.data["rows"] if row["done"]], ["hero:1"])
        # another member reads the same tick, and may not tick himself
        self.client.force_authenticate(user=self.viewer)
        read = self.client.get(self.url)
        self.assertEqual(([row["done"] for row in read.data["rows"]][0], read.data["can_tick"]), (True, False))
        self.assertEqual(self.client.post(self.url, {"key": "hero:1", "done": False}, format="json").status_code, 403)

        self.client.force_authenticate(user=self.player)
        self.client.post(self.url, {"key": "hero:1", "done": True}, format="json")  # again: nothing changes
        self.client.post(self.url, {"key": "hero:1", "done": False}, format="json")
        self.assertEqual([row["done"] for row in self._rows(self.player)], [False] * 5)

    def test_a_tick_survives_a_camp_save(self):
        self.client.force_authenticate(user=self.player)
        self.client.post(self.url, {"key": "hero:7", "done": True}, format="json")
        self.participant.refresh_from_db()
        save_camp(self.participant, {"camp": {}})

        self.assertEqual([row["key"] for row in self._rows(self.player) if row["done"]], ["hero:7"])

    def test_refuses_a_row_with_nothing_left_and_a_battle_it_wasnt_in(self):
        self.client.force_authenticate(user=self.player)

        lena = self.client.post(self.url, {"key": "hero:2", "done": True}, format="json")
        self.assertEqual(lena.status_code, 400)
        self.assertEqual(self.client.post(self.url, {"key": "hero:1"}, format="json").status_code, 400)
        other = self.make_battle()
        missing = f"/api/warbands/{self.warband.id}/battles/{other.id}/still-to-do/"
        self.assertEqual(self.client.get(missing).status_code, 404)
        self.client.force_authenticate(user=self.outsider)
        self.assertEqual(self.client.get(self.url).status_code, 404)

    def test_reads_in_a_fixed_number_of_queries(self):
        self.client.force_authenticate(user=self.viewer)
        # the warband, the membership, the participant; the edit check reads the membership already held
        with self.assertNumQueries(3):
            self.assertEqual(self.client.get(self.url).status_code, 200)
