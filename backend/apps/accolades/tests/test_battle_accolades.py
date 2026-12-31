"""Battle accolades (William, 3 Dec 2026): worked out from a battle's live kills and its out-of-action data, enemies
only, at most one of each per unit per battle with the higher tier replacing the lower, and rebuilt with its pivotal
moments, so an undone take-down takes its accolade back."""

from datetime import UTC, datetime

from apps.accolades.models import UnitAccolade
from apps.accolades.services.campaign import check_after_battle
from apps.battles.models import Battle
from apps.campaigns.models import Campaign, CampaignSettings
from apps.campaigns.pivotal_moments import regenerate_pivotal_moments
from apps.warbands.models import Hero

from .support import AccoladeTestCase


class BattleAccoladeTests(AccoladeTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.mobs = [Hero.objects.create(warband=self.rival_warband, name=f"Mob {n}") for n in range(1, 6)]
        self.a, self.s, self.g = f"hero:{self.abbess.id}", f"henchman:{self.ana.id}", f"hireling:{self.gorg.id}"
        self.rats = [f"hero:{hero.id}" for hero in (self.skritch, self.rat, self.brute, self.youngblood, *self.mobs)]

    def fight(self, winners: list[int], monks_out: list[str] | None = None, rats_out: list[str] | None = None, **kw):
        battle = self.battle(winners, **kw)
        self.monks = self.fighter(battle, self.player, self.warband, [self.a, self.s, self.g], monks_out or [])
        self.rat_side = self.fighter(battle, self.rival, self.rival_warband, self.rats, rats_out or [])
        return battle

    def test_the_tallies_give_the_higher_tier_alone(self):
        battle = self.fight([self.warband.id])
        for mob in self.mobs:  # five in melee: Massacre, not Rampage
            self.kill(battle, self.abbess, mob, round=2, how="melee")
        for victim in (self.skritch, self.youngblood, self.brute, self.rat):  # four shot: Deadeye, not Sharpshooter
            self.kill(battle, self.gorg, victim, round=3, how="shooting")
        regenerate_pivotal_moments(battle)

        codes = dict.fromkeys(code for _name, code in self.awards(unit_name="Gorg"))
        self.assertIn("deadeye", codes)
        self.assertNotIn("sharpshooter", codes)
        self.assertIn("massacre", [code for _name, code in self.awards(unit_name="Abbess")])
        self.assertNotIn("rampage", [code for _name, code in self.awards(unit_name="Abbess")])
        gorg = set(codes)
        self.assertTrue({"giant_slayer", "kingslayer", "spellbreaker", "volley"} <= gorg)
        row = UnitAccolade.objects.get(unit_name="Gorg", code="deadeye")
        self.assertEqual((row.unit_key, row.key, row.battle_id), (self.g, f"battle:{battle.id}", battle.id))
        self.assertEqual(row.earned_at, battle.ended_at)

    def test_only_enemies_count_and_first_blood_is_the_first_turns(self):
        battle = self.fight([self.warband.id])
        zombie = {"victim_kind": "creature", "victim_key": "n1-2", "victim_name": "Zombie 2"}
        ogre = {"victim_kind": "someone_else", "victim_name": "Ogre"}
        dog = {"victim_kind": "temporary", "victim_key": "custom:dog", "victim_name": "Dog"}
        self.kill(battle, self.abbess, zombie, round=1, how="magic")  # a creature: no First Blood, no Spellslinger
        self.kill(battle, self.abbess, ogre, round=1, how="magic")
        self.kill(battle, self.ana, dog | {"victim_warband": self.rival_warband}, round=1, how="melee")  # their own
        self.kill(battle, self.skritch, self.abbess_victim(), round=2, how="melee")
        regenerate_pivotal_moments(battle)

        self.assertEqual(self.awards(code="first_blood"), [("Ana", "first_blood")])
        self.assertEqual(self.awards(code="spellslinger"), [])
        henchman = UnitAccolade.objects.get(code="first_blood")
        self.assertEqual((henchman.henchman_id, henchman.group_id), (self.ana.id, self.sisters.id))

    def abbess_victim(self) -> dict:
        return {
            "victim_kind": "hero",
            "victim_hero": self.abbess,
            "victim_warband": self.warband,
            "victim_name": "Abbess",
        }

    def test_no_first_blood_after_the_first_turn(self):
        battle = self.fight([])
        self.kill(battle, self.ana, self.rat, round=2, how="melee")
        regenerate_pivotal_moments(battle)
        self.assertEqual(self.awards(code="first_blood"), [])
        self.assertEqual(self.awards(code="spellbreaker"), [("Ana", "spellbreaker")])

    def test_the_same_turns_feats(self):
        battle = self.fight([])
        self.kill(battle, self.abbess, self.mobs[0], round=1, how="melee")
        self.kill(battle, self.abbess, self.mobs[1], round=1, how="melee")
        self.kill(battle, self.abbess, self.mobs[2], round=2, how="magic")
        self.kill(battle, self.abbess, self.mobs[3], round=2, how="magic")
        self.kill(battle, self.gorg, self.skritch, round=3, how="shooting")
        self.kill(battle, self.gorg, self.youngblood, round=3, how="melee")
        self.kill(battle, self.gorg, self.mobs[4], round=4, how="melee")
        self.kill(battle, self.gorg, self.brute, round=4, how="shooting")  # a second Shot and Steel turn: still one
        regenerate_pivotal_moments(battle)

        abbess = [code for _name, code in self.awards(unit_name="Abbess")]
        self.assertTrue({"whirlwind", "spellstorm", "rampage", "spellslinger"} <= set(abbess))
        self.assertEqual(
            [code for _name, code in self.awards(unit_name="Gorg", code="shot_and_steel")], ["shot_and_steel"]
        )
        gorg = [code for _name, code in self.awards(unit_name="Gorg")]
        self.assertIn("champion", abbess)  # 4 of the warband's 8 apiece: 3 or more, and half
        self.assertIn("champion", gorg)

    def test_champion_last_one_standing_and_against_all_odds(self):
        battle = self.fight([self.warband.id], monks_out=[self.s, self.g])
        self.monks.start_rating, self.monks.roster_json = (
            100,
            {"heroes": [{"key": self.a, "isLeader": True, "displayName": "Abbess"}]},
        )
        self.monks.save()
        self.rat_side.start_rating = 200
        self.rat_side.save()
        for mob in self.mobs[:3]:
            self.kill(battle, self.abbess, mob, round=2, how="melee")
        self.kill(battle, self.ana, self.mobs[3], round=2, how="melee")
        regenerate_pivotal_moments(battle)

        abbess = {code for _name, code in self.awards(unit_name="Abbess")}
        self.assertTrue({"champion", "last_one_standing", "against_all_odds"} <= abbess)

    def test_against_all_odds_needs_a_gap_of_100(self):
        battle = self.fight([self.warband.id])
        self.monks.start_rating, self.monks.roster_json = (
            120,
            {"heroes": [{"key": self.a, "isLeader": True, "displayName": "Abbess"}]},
        )
        self.monks.save()
        self.rat_side.start_rating = 219
        self.rat_side.save()
        regenerate_pivotal_moments(battle)
        self.assertEqual(self.awards(code="against_all_odds"), [])

    def test_an_undone_take_down_takes_its_accolade_back(self):
        battle = self.fight([])
        kill = self.kill(battle, self.gorg, self.brute, round=1, how="melee")
        regenerate_pivotal_moments(battle)
        self.assertIn(("Gorg", "giant_slayer"), self.awards())
        kill.voided_at = datetime(2026, 3, 24, tzinfo=UTC)
        kill.save()
        regenerate_pivotal_moments(battle)
        self.assertEqual(self.awards(), [])

    def test_nothing_is_awarded_when_off_before_they_started_or_for_a_reported_result(self):
        for case in ("off", "old", "reported"):
            with self.subTest(case):
                UnitAccolade.objects.all().delete()
                CampaignSettings.objects.filter(campaign=self.campaign).update(accolades=case != "off")
                start = datetime(2026, 6, 1, tzinfo=UTC) if case == "old" else datetime(2026, 1, 1, tzinfo=UTC)
                Campaign.objects.filter(id=self.campaign.id).update(accolades_from=start)
                flow = Battle.FLOW_TYPE_REPORTED_RESULT if case == "reported" else Battle.FLOW_TYPE_NORMAL
                battle = self.fight([], flow_type=flow)
                self.kill(battle, self.gorg, self.brute, round=1, how="melee")
                regenerate_pivotal_moments(battle)
                self.assertEqual(self.awards(), [])


class AccoladeMomentTests(AccoladeTestCase):
    """Each battle accolade is a pivotal moment of its name, its accolade riding on it, and a chronicle line."""

    def test_the_accolade_rides_its_moment_and_the_chronicle_tells_it(self):
        battle = self.battle([])
        self.fighter(battle, self.player, self.warband, [f"hireling:{self.gorg.id}"], [])
        self.fighter(battle, self.rival, self.rival_warband, [f"hero:{self.brute.id}"], [f"hero:{self.brute.id}"])
        kill = self.kill(battle, self.gorg, self.brute, round=2, how="melee")
        regenerate_pivotal_moments(battle)

        accolade = UnitAccolade.objects.get(code="giant_slayer")
        moment = accolade.moment
        assert moment is not None
        self.assertEqual(
            (moment.kind, moment.headline, moment.source_kill_id), ("giant_slayer", "Giant Slayer", kill.id)
        )
        self.client.force_authenticate(user=self.player)
        chronicle = self.client.get(f"/api/campaigns/{self.campaign.id}/chronicle/?kind=accolade").json()
        self.assertEqual(
            [(entry["kind"], entry["text"], entry["meta"]) for entry in chronicle],
            [("accolade", "Gorg earned Giant Slayer during Battle 1.", "Monks")],
        )

    def test_with_accolades_off_the_moment_stays_and_nobody_earns_it(self):
        CampaignSettings.objects.filter(campaign=self.campaign).update(accolades=False)
        battle = self.battle([])
        self.fighter(battle, self.player, self.warband, [f"hireling:{self.gorg.id}"], [])
        self.fighter(battle, self.rival, self.rival_warband, [f"hero:{self.brute.id}"], [])
        self.kill(battle, self.gorg, self.brute, round=2, how="melee")
        regenerate_pivotal_moments(battle)

        self.assertEqual([moment["kind"] for moment in self.moments(battle)], ["giant_slayer"])
        self.assertFalse(UnitAccolade.objects.exists())

    def test_a_temporary_units_take_downs_are_moments_naming_it_and_nobodys_accolade(self):
        # William, 7 Dec 2026: temporary units track kills; they are on no warband, so they hold no medal
        battle = self.battle([self.warband.id])
        self.fighter(battle, self.player, self.warband, [f"hero:{self.abbess.id}", "custom:dog"], [])
        rats = [f"hero:{hero.id}" for hero in (self.brute, self.skritch, self.rat)]
        self.fighter(battle, self.rival, self.rival_warband, rats, rats)
        for victim in (self.brute, self.skritch, self.rat):
            self.kill(battle, ("custom:dog", "War Dog", self.warband), victim, round=1, how="melee")
        regenerate_pivotal_moments(battle)

        moments = [(moment["kind"], moment["detail"]) for moment in self.moments(battle)]
        self.assertIn(("first_blood", "War Dog drew first blood against Brute."), moments)
        self.assertIn(("rampage", "War Dog took 3 enemies out of action."), moments)
        self.assertIn(("giant_slayer", "War Dog took the large target Brute out of action."), moments)
        self.assertFalse(UnitAccolade.objects.exists())
        check_after_battle(battle)  # the campaign accolades read it and pass it by
        self.assertFalse(UnitAccolade.objects.exists())
