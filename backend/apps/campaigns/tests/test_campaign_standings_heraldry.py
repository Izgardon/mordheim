"""The standings' banners (William, 6 Dec 2026: "would be cool to have a small version of it in the campaign standings
table"): `GET campaigns/<id>/players/` carries each warband's heraldry, read with its row, so no query is added."""

from apps.warbands.models import Warband

from .campaign_support import CampaignTestCase

PLAYERS_QUERIES = 6  # the memberships (the member check), the warbands, their units (three), the busy battles


class StandingsHeraldryTests(CampaignTestCase):
    @classmethod
    def setUpTestData(cls) -> None:
        super().setUpTestData()
        Warband.objects.filter(id=cls.warband.id).update(
            banner="swallowtail", sigil="wolf", sigil_color="#d4a73c", dice_color="#1f3a93"
        )

    def players(self) -> dict[str, dict]:
        self.client.force_authenticate(user=self.player)
        response = self.client.get(self.url("players/"))
        self.assertEqual(response.status_code, 200)
        return {row["warband"]["name"]: row["warband"] for row in response.data if row["warband"]}

    def test_each_warband_carries_its_banner_sigil_and_colours(self):
        warbands = self.players()

        monks = warbands["Monks"]
        self.assertEqual(
            {key: monks[key] for key in ("banner", "sigil", "sigil_color", "dice_color")},
            {"banner": "swallowtail", "sigil": "wolf", "sigil_color": "#d4a73c", "dice_color": "#1f3a93"},
        )
        rats = warbands["Rats"]  # none raised: blank, and its dice colour still sent
        self.assertEqual((rats["banner"], rats["sigil"], rats["sigil_color"]), ("", "", ""))
        self.assertEqual(rats["dice_color"], Warband.objects.get(id=self.rival_warband.id).dice_color)

    def test_the_banners_add_no_query(self):
        self.client.force_authenticate(user=self.player)
        with self.assertNumQueries(PLAYERS_QUERIES):
            self.assertEqual(self.client.get(self.url("players/")).status_code, 200)
