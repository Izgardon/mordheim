"""A roll looked up on a chart (services/chart_lookup.py): the dice's total, and the result it lands on."""

from django.test import SimpleTestCase

from apps.campaigns.models import CampaignChartRow
from apps.campaigns.services.chart_lookup import result_bounds, roll_total, row_for


def name(row: CampaignChartRow | None) -> str | None:
    return row.name if row else None


def rows(*results: str) -> list[CampaignChartRow]:
    return [CampaignChartRow(result=result, name=f"r{place}") for place, result in enumerate(results)]


class ChartLookupTests(SimpleTestCase):
    def test_the_dice_come_to_their_sum_and_a_d66_to_tens_and_units(self):
        self.assertEqual(
            [roll_total("D6", [4]), roll_total("2D6", [3, 5]), roll_total("3D6", [6, 6, 1]), roll_total("D66", [3, 5])],
            [4, 8, 13, 35],
        )
        self.assertEqual((roll_total("D3", [3]), roll_total("D100", [100])), (3, 100))

    def test_faces_that_dont_fit_the_dice_are_refused(self):
        for dice, faces in (("D6", [7]), ("D66", [3]), ("2D6", [1, 0]), ("D3", [4]), ("", [1])):
            with self.subTest(dice=dice, faces=faces), self.assertRaises(ValueError):
                roll_total(dice, faces)

    def test_a_result_is_a_number_a_span_or_a_floor(self):
        self.assertEqual(
            [result_bounds(text) for text in ("7", "3-4", "11-15", "4–6", "10+", "Auto", "Five 1s")],
            [(7, 7), (3, 4), (11, 15), (4, 6), (10, 10**6), None, None],
        )

    def test_a_roll_lands_on_the_first_result_holding_it(self):
        weather = rows("2-3", "4-5", "6-8", "9-10", "11-12")
        self.assertEqual([name(row_for(weather, total)) for total in (2, 3, 7, 12)], ["r0", "r0", "r2", "r4"])

        seaside = rows("11-15", "16", "21", "35", "35", "53-55", "66")
        self.assertEqual(
            [name(row_for(seaside, total)) for total in (11, 15, 16, 35, 54, 66)], ["r0", "r0", "r1", "r3", "r5", "r6"]
        )
        self.assertIsNone(row_for(seaside, 22))  # a number the book left out
        self.assertIsNone(row_for(rows("Auto", "Five 1s"), 5))
