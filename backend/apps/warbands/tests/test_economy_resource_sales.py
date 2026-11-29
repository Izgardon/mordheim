"""Selling a resource in one request: POST resources/<id>/sell/ (pass 2 PR A, BUG-68).

It used to be a PATCH of the amount and then a POST of the "Sell" ledger row; when the second failed, the
resource was gone and no gold came in.
"""

from typing import Any

from django.test import SimpleTestCase
from django.utils import timezone

from apps.battles.models import Battle, BattleParticipant
from apps.warbands.models import WarbandResource
from apps.warbands.services.summary import warband_gold
from apps.warbands.utils.wyrdstone_prices import size_band

from .roster_support import HENCHMEN, HERO, RosterTestCase, log_rows, make_unit, trade_rows


class SizeBandTests(SimpleTestCase):
    """The wyrdstone sell prices' column for a warband's size (William, 8 Nov 2026: the rulebook's table)."""

    def test_every_band_edge(self):
        edges = {0: 0, 1: 0, 3: 0, 4: 1, 6: 1, 7: 2, 9: 2, 10: 3, 12: 3, 13: 4, 15: 4, 16: 5, 40: 5}
        self.assertEqual({warriors: size_band(warriors) for warriors in edges}, edges)


class ResourceSaleTests(RosterTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.shards = WarbandResource.objects.create(warband=self.warband, name="Wyrdstone", amount=3)

    def _sell(self, resource_id: int | None = None, **body: Any) -> Any:
        url = f"/api/warbands/{self.warband.id}/resources/{resource_id or self.shards.id}/sell/"
        return self.client.post(url, body, format="json")

    def _amount(self) -> int:
        self.shards.refresh_from_db()
        return self.shards.amount

    def test_a_sale_takes_the_resource_and_writes_the_ledger_row_together(self):
        response = self._sell(quantity=2, price=35)

        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(list(body), ["resource", "trade", "summary", "warnings"])
        self.assertEqual(body["warnings"], [])
        self.assertEqual(
            body["resource"],
            {
                "id": self.shards.id,
                "warband_id": self.warband.id,
                "name": "Wyrdstone",
                "amount": 1,
                "is_default": False,
                "fixed": False,
            },
        )
        self.assertEqual(
            (body["trade"]["action"], body["trade"]["description"], body["trade"]["price"]),
            ("Sell", "Wyrdstone x 2", 35),
        )
        self.assertEqual(body["summary"], self.client.get(f"/api/warbands/{self.warband.id}/summary/").json())
        self.assertEqual((self._amount(), warband_gold(self.warband.id), body["summary"]["gold"]), (1, 35, 35))
        self.assertEqual(trade_rows(self.warband), [("Sell", "Wyrdstone x 2", 35, None)])

        last = self._sell(quantity=1, price=0)
        self.assertEqual((last.json()["resource"]["amount"], last.json()["trade"]["description"]), (0, "Wyrdstone"))

    def test_a_second_sale_since_the_last_battle_warns_and_goes_ahead(self):
        # William, 29 Nov 2026: "warning when selling primary resource for a second time after a battle saying you
        # have done this already", in camp and between battles alike
        WarbandResource.objects.create(warband=self.warband, name="Treasure", amount=2)
        again = [{"code": "sold_again", "message": "You've already sold Wyrdstone since your last battle."}]
        self.assertEqual(self._sell(quantity=1, price=10).json()["warnings"], [])
        self.assertEqual(self._sell(quantity=1, price=10).json()["warnings"], again)  # sold, and warned
        self.assertEqual(self._amount(), 1)
        battle = self.make_battle()
        BattleParticipant.objects.create(
            battle=battle, user=self.player, warband=self.warband, status="finished_battle", finished_at=timezone.now()
        )

        with self.assertNumQueries(16):  # the sale's own reads and writes, and one more for the warning
            first = self._sell(quantity=1, price=10)
        self.assertEqual(first.json()["warnings"], [])  # a new battle since: a fresh start
        cancelled = self.make_battle()
        Battle.objects.filter(id=cancelled.id).update(status=Battle.STATUS_CANCELED)
        BattleParticipant.objects.create(
            battle=cancelled,
            user=self.player,
            warband=self.warband,
            status="finished_battle",
            finished_at=timezone.now(),
        )
        self.shards.amount = 2
        self.shards.save(update_fields=["amount"])
        self.assertEqual(self._sell(quantity=1, price=10).json()["warnings"], again)  # a cancelled one doesn't count

    def test_a_sale_leaves_a_plain_log_line(self):
        # the Log reads "Sold 3 Wyrdstone for 65 gc", worded from the payload
        self.shards.amount = 5
        self.shards.save()

        self._sell(quantity=3, price=65)
        self._sell(quantity=9, price=1)  # more than is left: nothing sold, nothing logged

        self.assertEqual(
            log_rows(self.warband),
            [("resources", "sold", {"resource": "Wyrdstone", "quantity": 3, "price": 65}, None)],
        )

    def test_the_summary_gives_the_warbands_size_band(self):
        # the warriors the "of 15" figure counts: here 3 heroes and a group of 6, the 7-9 band
        self.assertEqual(self._summary()["size_band"], 0)
        for name in ("Captain", "Champion", "Youngblood"):
            make_unit(HERO, self.warband, name=name)
        make_unit(HENCHMEN, self.warband, members=tuple(f"Warrior {n}" for n in range(6)))

        summary = self._summary()

        self.assertEqual((summary["unit_count"], summary["size_band"]), (9, 2))

    def _summary(self) -> Any:
        return self.client.get(f"/api/warbands/{self.warband.id}/summary/").json()

    def test_selling_more_than_held_sells_nothing(self):
        response = self._sell(quantity=4, price=10)

        self.assertEqual(
            (response.status_code, response.json()),
            (400, {"detail": "Not enough Wyrdstone to sell.", "code": "not_enough_resource"}),
        )
        self.assertEqual((self._amount(), trade_rows(self.warband)), (3, []))

    def test_bad_sales_and_unknown_resources(self):
        theirs = WarbandResource.objects.create(warband=self.rival, name="Warpstone", amount=5)
        for body, errors in (
            ({"quantity": 0, "price": 1}, ["quantity"]),
            ({"quantity": 1, "price": -1}, ["price"]),
            ({"price": 1}, ["quantity"]),
            ({"quantity": 1}, ["price"]),
        ):
            with self.subTest(body=body):
                response = self._sell(**body)
                self.assertEqual((response.status_code, list(response.json())), (400, errors))
        for resource_id in (theirs.id, 999999):
            response = self._sell(resource_id, quantity=1, price=1)
            self.assertEqual((response.status_code, response.json()), (404, {"detail": "Not found"}))
        self.assertEqual((self._amount(), trade_rows(self.warband), trade_rows(self.rival)), (3, [], []))

    def test_only_editors_may_sell(self):
        for user, expected in ((self.viewer, 403), (self.outsider, 404), (self.manager, 200)):
            with self.subTest(user=user.email):
                self.client.force_authenticate(user=user)
                self.assertEqual(self._sell(quantity=1, price=1).status_code, expected)
        self.assertEqual(self._amount(), 2)
