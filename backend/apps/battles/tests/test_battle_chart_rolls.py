"""Random happenings (William, 2 Dec 2026; services/chart_rolls.py): a player in the fight rolls one of the campaign's
charts flagged for battle, with the app's dice or the faces he rolled at the table, and the server's lookup of the
result goes to every player's feed as a `chart_rolled` event. Nothing is applied to a unit."""

from apps.battles.models import Battle, BattleEvent, BattleParticipant
from apps.campaigns.models import CampaignChart

from .battle_support import BattleTestCase


class ChartRollTests(BattleTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.seaside = CampaignChart.objects.create(
            campaign=self.campaign, title="Seaside Situations", dice="D66", battle_roll="each_turn"
        )
        self.what = self.seaside.rows.create(order=0, result="11-15", name="What is that!?", text="A monster.")
        self.rats = self.seaside.rows.create(order=1, result="35", name="Rats", text="A swarm.")
        self.booty = CampaignChart.objects.create(campaign=self.campaign, title="Booty", dice="2D6")
        self.battle_id = self.to_active()

    def roll(self, user, chart: CampaignChart, faces: list[int]):
        return self.post_as(user, self.url(self.battle_id, "chart-rolls"), {"chart_id": chart.id, "faces": faces})

    def test_a_roll_finds_its_result_and_goes_to_everyones_feed(self):
        self.battle_events.reset_mock()
        with self.assertNumQueries(10):  # the write, the chart and its results, the answer
            answer = self.ok(self.roll(self.viewer, self.seaside, [3, 5]), 201).data

        event = answer["events"][0]
        self.assertEqual(event["type"], "chart_rolled")
        self.assertEqual(
            event["payload_json"],
            {
                "chart_id": self.seaside.id,
                "title": "Seaside Situations",
                "when": "each_turn",
                "dice": "D66",
                "faces": [3, 5],
                "total": 35,
                "round": 1,
                "row": {"id": self.rats.id, "result": "35", "name": "Rats"},
            },
        )
        self.assertEqual(self.battle_events.call_count, 1)  # the battle's broadcast carries it
        self.assertIn("chart_rolled", str(self.battle_events.call_args))
        self.assertIn("chart_rolled", self.event_types(self.battle_id))

    def test_a_total_no_result_holds_lands_on_none(self):
        answer = self.ok(self.roll(self.player, self.seaside, [6, 6]), 201).data

        self.assertEqual((answer["events"][0]["payload_json"]["total"], answer["events"][0]["payload_json"]["row"]), (66, None))  # fmt: skip

    def test_only_a_chart_flagged_for_battle_of_this_campaign(self):
        refused = self.roll(self.player, self.booty, [3, 4])
        self.assertEqual((refused.status_code, refused.data["code"]), (404, "not_a_battle_chart"))
        response = self.post_as(self.player, self.url(self.battle_id, "chart-rolls"), {"chart_id": 99999, "faces": [1]})
        self.assertEqual(response.status_code, 404)
        self.assertFalse(BattleEvent.objects.filter(type="chart_rolled").exists())

    def test_faces_that_dont_fit_its_dice_are_refused(self):
        for faces in ([7, 1], [3], "35", []):
            with self.subTest(faces=faces):
                self.assertEqual(self.roll(self.player, self.seaside, faces).status_code, 400)  # type: ignore[arg-type]

    def test_only_while_the_fight_is_on_and_by_a_player_in_it(self):
        self.assertEqual(self.roll(self.campaign_owner, self.seaside, [1, 1]).status_code, 404)  # not a player
        self.finish(self.battle_id, [])
        self.assertEqual(self.roll(self.player, self.seaside, [1, 1]).status_code, 400)


class PreBattleChartRollTests(BattleTestCase):
    """The game's own rolls (the weather) are made in the pre-battle (William, 10 Dec 2026: "can we move start of the
    game rolls like weather into the pre battle"), by anyone still in it."""

    def setUp(self) -> None:
        super().setUp()
        self.weather = CampaignChart.objects.create(
            campaign=self.campaign, title="Weather", dice="2D6", battle_roll="game_start"
        )
        self.fog = self.weather.rows.create(order=0, result="2-6", name="Fog", text="Visibility is 8 inches.")
        self.clear = self.weather.rows.create(order=1, result="7-12", name="Clear", text="Nothing changes.")
        self.battle_id = self.to_prebattle()

    def roll(self, user, faces: list[int]):
        return self.post_as(
            user, self.url(self.battle_id, "chart-rolls"), {"chart_id": self.weather.id, "faces": faces}
        )

    def test_a_player_in_the_pre_battle_rolls_the_games_chart(self):
        self.assertEqual(self.battle(self.battle_id).status, "prebattle")
        self.battle_events.reset_mock()
        with self.assertNumQueries(10):  # the write, the chart and its results, the answer
            answer = self.ok(self.roll(self.viewer, [2, 3]), 201).data

        payload = answer["events"][0]["payload_json"]
        self.assertEqual((payload["when"], payload["total"], payload["row"]["id"]), ("game_start", 5, self.fog.id))
        self.assertEqual(self.battle_events.call_count, 1)
        self.assertIn("chart_rolled", self.event_types(self.battle_id))

    def test_not_by_someone_who_left_the_pre_battle_or_isnt_in_it(self):
        BattleParticipant.objects.filter(battle_id=self.battle_id, user=self.viewer).update(
            status=BattleParticipant.STATUS_CANCELED_PREBATTLE
        )
        refused = self.roll(self.viewer, [3, 4])
        self.assertEqual((refused.status_code, refused.data["code"]), (400, "not_in_battle"))
        self.assertEqual(self.roll(self.campaign_owner, [3, 4]).status_code, 404)  # not a player
        self.assertFalse(BattleEvent.objects.filter(type="chart_rolled").exists())

    def test_not_while_the_battle_is_still_gathering_its_players(self):
        Battle.objects.filter(id=self.battle_id).update(status=Battle.STATUS_INVITING)
        refused = self.roll(self.player, [3, 4])
        self.assertEqual((refused.status_code, refused.data["code"]), (400, "battle_status_changed"))
