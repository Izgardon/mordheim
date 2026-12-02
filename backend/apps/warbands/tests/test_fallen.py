"""The Hall of the Fallen (William, 2 Dec 2026): `warbands/<id>/fallen/` lists a warband's dead heroes, hired swords and
henchmen, newest death first, each with his deeds and how he died in the server's words, for any member, in a fixed
number of queries. A death records when and where: a post battle's Dead result its battle, Edit none."""

from datetime import timedelta
from typing import Any

from django.utils import timezone

from apps.battles.models import Battle, BattleParticipant
from apps.special.models import Special
from apps.warbands.models import Hero, HeroSpecial, Hireling
from apps.warbands.units.death import settle_death

from .roster_support import HENCHMEN, HERO, HIRELING, RosterTestCase, make_unit, record_kill, unit_url


class DeathIsRecordedTests(RosterTestCase):
    def test_a_dead_result_records_its_battle_and_when(self):
        hero = make_unit(HERO, self.warband, name="Aldric")

        self.play_battle({f"hero:{hero.id}": 0}, extra={f"hero:{hero.id}": {"dead": True}})

        hero.refresh_from_db()
        battle = Battle.objects.filter(participants__warband=self.warband).get()
        self.assertTrue(hero.dead)
        self.assertEqual(hero.died_in_id, battle.id)
        self.assertIsNotNone(hero.died_at)

    def test_a_henchman_dying_in_a_post_battle_records_it_too(self):
        group = make_unit(HENCHMEN, self.warband, members=("Hans", "Fritz"))
        hans, fritz = group.henchmen.order_by("id")

        self.play_battle(
            {f"henchman:{hans.id}": 0, f"henchman:{fritz.id}": 0}, extra={f"henchman:{hans.id}": {"dead": True}}
        )

        hans.refresh_from_db()
        fritz.refresh_from_db()
        self.assertIsNotNone(hans.died_in_id)
        self.assertIsNone(fritz.died_at)

    def test_edit_records_a_death_with_no_battle(self):
        for kind in (HERO, HIRELING):
            with self.subTest(kind=kind.key):
                unit = make_unit(kind, self.warband)
                url = unit_url(kind, self.warband.id, unit.id)

                self.assertEqual(self.client.patch(url, {"dead": True}, format="json").status_code, 200)
                unit.refresh_from_db()
                self.assertIsNotNone(unit.died_at)
                self.assertIsNone(unit.died_in_id)

    def test_a_member_set_dead_in_his_groups_edit_is_recorded(self):
        group = make_unit(HENCHMEN, self.warband, members=("Hans", "Fritz"))
        hans, fritz = group.henchmen.order_by("id")
        members = [{"id": hans.id, "name": "Hans", "dead": True}, {"id": fritz.id, "name": "Fritz"}]

        response = self.client.patch(
            unit_url(HENCHMEN, self.warband.id, group.id), {"henchmen": members}, format="json"
        )

        self.assertEqual(response.status_code, 200, response.data)
        hans.refresh_from_db()
        self.assertTrue(hans.dead)
        self.assertIsNotNone(hans.died_at)


class FallenTests(RosterTestCase):
    url: str

    def setUp(self) -> None:
        super().setUp()
        self.url = f"/api/warbands/{self.warband.id}/fallen/"
        self.now = timezone.now()

    def battle(self, number: int, scenario: str = "Bridge", **units: Any) -> Battle:
        """An ended battle the warband fought with `units` (keys) brought."""
        battle = Battle.objects.create(
            campaign=self.campaign,
            created_by_user=self.player,
            scenario=scenario,
            status=Battle.STATUS_ENDED,
            number=number,
            ended_at=self.now,
        )
        BattleParticipant.objects.create(
            battle=battle, user=self.player, warband=self.warband, selected_unit_keys_json=units.get("keys", [])
        )
        return battle

    def dead(self, kind: Any, name: str, days: int, battle: Battle | None = None, **fields: Any) -> Any:
        died_at = self.now - timedelta(days=days)
        return make_unit(kind, self.warband, name=name, dead=True, died_at=died_at, died_in=battle, **fields)

    def test_lists_the_dead_newest_first_each_with_how_he_died(self):
        aldric = make_unit(HERO, self.warband, name="Aldric", unit_type="Captain")
        first = self.battle(6, keys=[f"hero:{aldric.id}"])
        seventh = self.battle(7, "Skirmish", keys=[f"hero:{aldric.id}"])
        aldric.dead, aldric.died_at, aldric.died_in = True, self.now - timedelta(days=1), seventh
        aldric.level_up_history = [{"code": "S"}, {"code": "Skill", "pick": "Step Aside"}]
        aldric.save()
        grukk = make_unit(HERO, self.rival, name="Grukk", unit_type="Ogre")
        record_kill(
            seventh, grukk, "Aldric", self.warband, victim_hero=aldric, killed=True, killer_type="Ogre"
        )  # the Dead result's kill
        smashed = Special.objects.create(name="Smashed Leg", type="Injury", category="injury")
        HeroSpecial.objects.create(hero=aldric, special=smashed)
        record_kill(first, aldric, "Rat One", self.rival, killed=True)
        record_kill(first, aldric, "Rat Two", self.rival)  # out of action, and lived
        sword = self.dead(HIRELING, "Bruno", 3, battle=first)
        by_hand = self.dead(HERO, "Otto", 2)
        make_unit(HERO, self.warband, name="Living")
        self.dead(HERO, "Gone", 0, dismissed_at=self.now)  # dismissed: he has left

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, 200, response.data)
        fallen = response.data["fallen"]
        self.assertEqual([row["name"] for row in fallen], ["Aldric", "Otto", "Bruno"])
        first_row = fallen[0]
        self.assertEqual(first_row["death"], "Slain by Grukk (Ogre) of Rats at Battle 7, Skirmish.")
        self.assertEqual(first_row["battle"], {"id": seventh.id, "number": 7, "scenario": "Skirmish"})
        self.assertEqual((first_row["battles_fought"], first_row["taken_out"]), (2, 2))
        self.assertEqual(first_row["killed"], ["Rat One"])
        self.assertEqual(first_row["advances"], ["+1 Strength", "New skill: Step Aside"])
        self.assertEqual((first_row["type"], first_row["injuries"]), ("Captain", ["Smashed Leg"]))
        self.assertEqual(fallen[1]["death"], f"Died on {(by_hand.died_at).strftime('%d/%m/%y')}.")
        self.assertIsNone(fallen[1]["battle"])
        self.assertEqual(
            (fallen[2]["key"], fallen[2]["death"]), (f"hireling:{sword.id}", "Died after Battle 6, Bridge.")
        )

    def test_a_henchman_is_remembered_as_himself_with_his_group(self):
        group = make_unit(HENCHMEN, self.warband, name="Black Knives", unit_type="Warrior", members=("Hans", "Fritz"))
        hans = group.henchmen.get(name="Hans")
        battle = self.battle(2, keys=[f"henchman:{hans.id}"])
        hans.dead, hans.died_at, hans.died_in = True, self.now, battle
        hans.save()

        fallen = self.client.get(self.url).data["fallen"]

        self.assertEqual(len(fallen), 1)
        self.assertEqual((fallen[0]["key"], fallen[0]["name"], fallen[0]["type"]), (f"henchman:{hans.id}", "Hans", "Warrior"))  # fmt: skip
        self.assertEqual(fallen[0]["group"], {"id": group.id, "name": "Black Knives"})
        self.assertEqual((fallen[0]["battles_fought"], fallen[0]["death"]), (1, "Died after Battle 2, Bridge."))

    def test_any_member_reads_it_and_nobody_else(self):
        self.client.force_authenticate(user=self.viewer)
        self.assertEqual(self.client.get(self.url).status_code, 200)
        self.client.force_authenticate(user=self.outsider)
        self.assertEqual(self.client.get(self.url).status_code, 404)
        self.client.force_authenticate(user=self.player)
        self.assertEqual(self.client.post(self.url, {}).status_code, 405)

    def test_reads_in_a_fixed_number_of_queries_however_many_have_fallen(self):
        battle = self.battle(1)
        self.dead(HERO, "One", 1, battle=battle)
        with self.assertNumQueries(8):
            self.client.get(self.url)
        for number in range(3):
            killer = self.dead(HIRELING, f"Sword {number}", number + 2, battle=battle)
            record_kill(battle, killer, "Rat", self.rival, killed=True)
            group = make_unit(HENCHMEN, self.warband, members=("Hans",))
            group.henchmen.update(dead=True, died_at=self.now)
        self.dead(HERO, "Two", 9)

        with self.assertNumQueries(8):
            response = self.client.get(self.url)
        self.assertEqual(len(response.data["fallen"]), 8)
        self.assertEqual(Hireling.objects.filter(dead=True).count() + Hero.objects.filter(dead=True).count(), 5)


class SettleDeathTests(RosterTestCase):
    def test_one_alive_again_keeps_no_death(self):
        battle = self.make_battle()
        hero = make_unit(HERO, self.warband, dead=True, died_at=timezone.now(), died_in=battle)
        hero.dead = False

        self.assertEqual(settle_death(hero), ["died_at", "died_in"])
        self.assertEqual((hero.died_at, hero.died_in_id), (None, None))
        self.assertEqual(settle_death(hero), [])
