"""Reading accolades: the registry's words for every page, and each unit payload's own (heroes, hired swords, each
henchman on his member row, the Hall of the Fallen), read with the unit's row so no read grows with them."""

from typing import Any

from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.accolades.models import UnitAccolade
from apps.accolades.rules import ACCOLADES

from .support import AccoladeTestCase


class AccoladeReadingTests(AccoladeTestCase):
    def award(self, code: str, unit: Any, battle: Any = None, key: str = "", **columns: Any) -> UnitAccolade:
        kind = {"Hero": "hero", "Hireling": "hireling", "Henchman": "henchman"}[type(unit).__name__]
        if kind == "henchman":
            columns |= {"henchman": unit, "group": unit.group}
            warband = unit.group.warband
        else:
            columns |= {kind: unit}
            warband = unit.warband
        return UnitAccolade.objects.create(
            campaign=self.campaign,
            warband=warband,
            unit_kind=kind,
            unit_key=f"{kind}:{unit.id}",
            unit_name=unit.name,
            code=code,
            key=key or (f"battle:{battle.id}" if battle else ""),
            battle=battle,
            **columns,
        )

    def sheet(self) -> tuple[dict[str, Any], int]:
        self.client.force_authenticate(user=self.player)
        with CaptureQueriesContext(connection) as captured:
            response = self.client.get(f"/api/warbands/{self.warband.id}/sheet/")
        self.assertEqual(response.status_code, 200)
        return response.json(), len(captured)

    def test_the_registry_words_every_accolade(self):
        self.client.force_authenticate(user=self.player)
        with self.assertNumQueries(0):
            response = self.client.get("/api/accolades/")
        rows = response.json()
        self.assertEqual(len(rows), len(ACCOLADES))
        first = rows[0]
        self.assertEqual(
            first,
            {
                "code": "first_blood",
                "name": "First Blood",
                "line": "The battle's first enemy taken out of action, in its first turn.",
                "group": "battle",
                "tier": "bronze",
                "icon": "GiBloodySword",
                "theme": "kills",
            },
        )
        self.assertEqual({row["theme"] for row in rows}, {"kills", "shooting", "magic", "endurance", "coin"})
        self.assertIn("max-age=86400", response["Cache-Control"])
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get("/api/accolades/").status_code, 401)

    def test_the_sheet_carries_each_units_own_gold_first_without_a_query_more(self):
        _, before = self.sheet()
        one, two = self.battle([]), self.battle([])
        self.award("giant_slayer", self.abbess, one)
        self.award("giant_slayer", self.abbess, two)
        self.award("veteran", self.abbess, two)
        self.award("seasoned", self.abbess, one, replaced=True)  # Veteran took its place
        self.award("first_blood", self.gorg, one)
        self.award("unscathed", self.ana, two, key="run:1")

        sheet, after = self.sheet()

        self.assertEqual(after, before)
        [abbess] = [hero for hero in sheet["heroes"] if hero["id"] == self.abbess.id]
        self.assertEqual(
            [(entry["code"], entry["count"]) for entry in abbess["accolades"]], [("veteran", 1), ("giant_slayer", 2)]
        )
        self.assertEqual(
            [(row["battle_id"], row["battle_number"]) for row in abbess["accolades"][1]["earned"]],
            [(one.id, 1), (two.id, 2)],
        )
        [gorg] = sheet["hirelings"]
        self.assertEqual([entry["code"] for entry in gorg["accolades"]], ["first_blood"])
        [sisters] = sheet["henchmen_groups"]
        [ana] = sisters["henchmen"]
        self.assertEqual([entry["code"] for entry in ana["accolades"]], ["unscathed"])

    def test_the_fallen_keep_theirs(self):
        self.award("kingslayer", self.abbess, self.battle([]))
        type(self.abbess).objects.filter(id=self.abbess.id).update(dead=True)
        self.client.force_authenticate(user=self.player)
        [fallen] = self.client.get(f"/api/warbands/{self.warband.id}/fallen/").json()["fallen"]
        self.assertEqual(
            [(entry["code"], entry["count"]) for entry in fallen["unit"]["accolades"]], [("kingslayer", 1)]
        )
