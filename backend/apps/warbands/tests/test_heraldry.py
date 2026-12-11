"""A warband's heraldry (William, 6 Dec 2026): no banner until its player raises one, then its shape, its sigil and
the sigil's colour, read with the warband's row; the banner's field is its dice colour."""

from typing import Any

from apps.warbands.heraldry import Banner
from apps.warbands.models import Warband

from .roster_support import RosterTestCase

SHEET_QUERIES = 9  # this roster's sheet as it read before heraldry: the heraldry is columns of the warband's row
RAISED = {"banner": "gonfalon", "sigil": "horned_skull", "sigil_color": "#b8860b"}


class HeraldryTests(RosterTestCase):
    def _patch(self, body: dict[str, Any], user: Any = None) -> Any:
        self.client.force_authenticate(user=user or self.player)
        return self.client.patch(f"/api/warbands/{self.warband.id}/", body, format="json")

    def _heraldry(self) -> tuple[str, str, str]:
        return Warband.objects.values_list("banner", "sigil", "sigil_color").get(pk=self.warband.id)

    def test_a_warband_has_no_banner_until_one_is_raised(self):
        answer = self.client.get(f"/api/warbands/{self.warband.id}/").data

        self.assertEqual((answer["banner"], answer["sigil"], answer["sigil_color"]), ("", "", ""))

    def test_its_player_raises_a_banner_and_the_sheet_reads_it_with_no_query_more(self):
        answer = self._patch(RAISED)

        self.assertEqual(answer.status_code, 200, answer.data)
        self.assertEqual({key: answer.data[key] for key in RAISED}, RAISED)
        with self.assertNumQueries(SHEET_QUERIES):
            sheet = self.client.get(f"/api/warbands/{self.warband.id}/sheet/").data
        self.assertEqual({key: sheet["warband"][key] for key in RAISED}, RAISED)

    def test_a_blank_banner_takes_it_down_and_a_blank_colour_is_bone(self):
        self._patch(RAISED)

        self.assertEqual(self._patch({"banner": "", "sigil_color": ""}).status_code, 200)
        self.assertEqual(self._heraldry(), ("", "horned_skull", ""))

    def test_an_unknown_banner_sigil_or_colour_is_refused_in_the_servers_words(self):
        answer = self._patch({"banner": "flag", "sigil": "manticore", "sigil_color": "gold"})

        self.assertEqual(answer.status_code, 400)
        self.assertEqual(
            answer.data,  # the warband PATCH's serializer errors, as its other fields answer
            {
                "banner": ["There is no banner called flag."],
                "sigil": ["There is no sigil called manticore."],
                "sigil_color": ["A colour is a hex colour, such as #f2e7d2."],
            },
        )
        self.assertEqual(self._heraldry(), ("", "", ""))

    def test_only_whoever_may_edit_the_warband_changes_it(self):
        self.assertEqual(self._patch({"banner": "pennant"}, user=self.viewer).status_code, 403)
        self.assertEqual(self._patch({"banner": "war_banner", "sigil": "wolf"}, user=self.manager).status_code, 200)
        self.assertEqual(self._heraldry(), ("war_banner", "wolf", ""))

    def test_the_sigils_added_later_are_choices_too(self):
        for sigil in ("goat", "tentacle", "mailed_fist", "cog", "burning_tower", "toadstool"):
            self.assertEqual(self._patch({"banner": "pennant", "sigil": sigil}).status_code, 200, sigil)
            self.assertEqual(self._heraldry(), ("pennant", sigil, ""))

    def test_the_game_icons_sigils_are_choices_too(self):
        for sigil in ("kraken", "sea_serpent", "crowned_skull", "crossed_axes", "blood_chalice", "dead_tree"):
            self.assertEqual(self._patch({"banner": "pennant", "sigil": sigil}).status_code, 200, sigil)
            self.assertEqual(self._heraldry(), ("pennant", sigil, ""))

    def test_the_evil_shapes_replace_the_four_plainest(self):
        for shape in ("flayed_hide", "bat_wing", "maw", "trophy"):
            self.assertEqual(self._patch({"banner": shape}).status_code, 200, shape)
            self.assertEqual(self._heraldry(), (shape, "", ""))
        for gone in ("square", "triangle", "rounded", "notched"):
            answer = self._patch({"banner": gone})
            self.assertEqual(answer.data, {"banner": [f"There is no banner called {gone}."]}, gone)
        self.assertEqual(len(Banner.choices), 14)
