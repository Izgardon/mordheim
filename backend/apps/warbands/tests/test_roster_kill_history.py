"""A unit's out of actions and kills, for his card's modal (William, 29 Nov 2026: "on the popup only list names of
people they have killed, have an initial simple line of 'this char has taken X units out of action' followed by their
kill list"): from battle_kill, of his own campaign's battles only, in one read; a henchmen group's are its members',
each kill naming the member who scored it."""

from typing import Any

from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.battles.models import Battle
from apps.campaigns.models import Campaign

from .roster_support import HENCHMEN, KINDS, Kind, RosterTestCase, make_unit, record_kill, unit_url


class KillHistoryTests(RosterTestCase):
    def _killer(self, kind: Kind) -> tuple[Any, Any]:
        unit = make_unit(kind, self.warband)
        return unit, (unit.henchmen.first() if kind is HENCHMEN else unit)

    def test_kills_recorded_in_another_campaigns_battle_are_not_listed(self):
        elsewhere = Battle.objects.create(
            campaign=Campaign.objects.get(name="Elsewhere"),
            created_by_user=self.outsider,
            scenario="Elsewhere",
            status=Battle.STATUS_ENDED,
        )
        ours = self.make_battle("Ours")
        for kind in KINDS:
            with self.subTest(kind=kind.key):
                unit, killer = self._killer(kind)
                record_kill(ours, killer, "Rat", self.rival)
                record_kill(elsewhere, killer, "Lizard", self.rival)

                response = self.client.get(unit_url(kind, self.warband.id, unit.id, "kill-history/"))

                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["taken_out"], 1)

    def test_the_kills_are_one_read_whatever_their_number(self):
        battle = self.make_battle()
        for kind in KINDS:
            with self.subTest(kind=kind.key):
                unit, killer = self._killer(kind)
                for victim in ("Rat", "Rat Two", "Rat Three"):
                    record_kill(battle, killer, victim, self.rival)
                with CaptureQueriesContext(connection) as captured:
                    response = self.client.get(unit_url(kind, self.warband.id, unit.id, "kill-history/"))

                self.assertEqual(response.json()["taken_out"], 3)
                reads = [query["sql"] for query in captured if 'FROM "battle_kill"' in query["sql"]]
                self.assertEqual(len(reads), 1)

    def test_only_the_names_of_those_rolled_dead_are_listed_oldest_first(self):
        battle = self.make_battle()
        for kind in KINDS:
            with self.subTest(kind=kind.key):
                unit, killer = self._killer(kind)
                record_kill(battle, killer, "Rat", self.rival, killed=True)
                record_kill(battle, killer, "Ogre", self.rival)  # taken out of action, and lived
                record_kill(battle, killer, "", self.rival, victim_type="Youngblood", killed=True)

                body = self.client.get(unit_url(kind, self.warband.id, unit.id, "kill-history/")).json()

                member = killer.id if kind is HENCHMEN else None
                self.assertEqual(body["taken_out"], 3)
                self.assertEqual(
                    [(entry["name"], entry["henchman_id"]) for entry in body["killed"]],
                    [("Rat", member), ("A Youngblood", member)],
                )
