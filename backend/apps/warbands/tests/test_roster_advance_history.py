"""A unit's advances on his card (William, 29 Nov 2026: "only advances and only the advance they took (strength, new
skill etc), dont need the dice rolled or battle"): his payload's `advances`, one line per level-up history entry, in
order, worded by the server (units/services/advance_lines.py); a pick made with the advance or later names it."""

from typing import Any

from apps.spells.models import Spell

from .roster_support import HENCHMEN, HERO, HIRELING, Kind, RosterTestCase, make_unit, unit_url


class AdvanceHistoryTests(RosterTestCase):
    def _advance(self, kind: Kind, unit: Any, advance: str, pick: dict[str, Any] | None = None) -> Any:
        body: dict[str, Any] = {"payload": {"hero": unit.name, "advance": {"id": advance}}}
        if pick is not None:
            body["pick"] = pick
        response = self.client.post(unit_url(kind, self.warband.id, unit.id, "level-up/"), body, format="json")
        self.assertEqual(response.status_code, 200, response.data)
        return response.json()

    def test_each_advance_is_what_he_took_in_the_order_he_took_it(self):
        for kind in (HERO, HIRELING):
            with self.subTest(kind=kind.key):
                unit = make_unit(kind, self.warband, level_up=3)
                self._advance(kind, unit, "S")
                self._advance(kind, unit, "Skill", {"list": "skills", "id": self.skills[0].id})
                answer = self._advance(kind, unit, "W")

                self.assertEqual(answer["advances"], ["+1 Strength", "New skill: Skill 0", "+1 Wound"])

    def test_a_pick_made_later_names_its_advance(self):
        hero = make_unit(HERO, self.warband, level_up=2)
        self._advance(HERO, hero, "Skill")
        self.assertEqual(self._advance(HERO, hero, "Skill")["advances"], ["New skill", "New skill"])

        url = unit_url(HERO, self.warband.id, hero.id, "pick/")
        answer = self.client.post(url, {"list": "skills", "id": self.skills[1].id}, format="json").json()

        self.assertEqual(answer["advances"], ["New skill: Skill 1", "New skill"])

    def test_a_priests_spell_is_a_prayer(self):
        prayer = Spell.objects.create(name="Hammer of Sigmar", type="Prayers of Sigmar", dc="Auto", roll=1)
        hero = make_unit(HERO, self.warband, level_up=1, caster="Priest")

        answer = self._advance(HERO, hero, "Spell", {"list": "spells", "id": prayer.id})

        self.assertEqual(answer["advances"], ["New prayer: Hammer of Sigmar"])

    def test_a_groups_advances_and_its_lads_got_talent(self):
        group = make_unit(HENCHMEN, self.warband, level_up=2, members=("Alpha", "Beta"))
        self._advance(HENCHMEN, group, "I")
        alpha = group.henchmen.order_by("id").first()

        promoted = self.client.post(
            unit_url(HENCHMEN, self.warband.id, group.id, "promote/"), {"henchman_id": alpha.id}, format="json"
        )

        self.assertEqual(promoted.status_code, 201, promoted.data)
        sheet = self.client.get(f"/api/warbands/{self.warband.id}/sheet/").json()
        [row] = [row for row in sheet["henchmen_groups"] if row["id"] == group.id]
        self.assertEqual(row["advances"], ["+1 Initiative", "Lad's got talent"])
        self.assertEqual(promoted.json()["hero"]["advances"], [])  # his own advance waits on his card

    def test_a_unit_who_took_none_has_none(self):
        hero = make_unit(HERO, self.warband)
        self.assertEqual(self.client.get(unit_url(HERO, self.warband.id, hero.id)).json()["advances"], [])
