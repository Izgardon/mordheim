"""Underdog experience (William, 2 Dec 2026; postbattle/underdog.py): the rulebook's "When a warband fights against an
enemy warband with a higher rating, its warriors earn extra Experience points", by the gap 0-50 none, 51-75 +1,
76-100 +2, 101-150 +3, 151-300 +4, 301+ +5, measured from the ratings as the battle started to the strongest
opponent's. The post battle suggests it beside "survived"; a campaign turns it off.
"""

from typing import Any

from django.test import SimpleTestCase

from apps.battles.models import Battle
from apps.battles.services.postbattle.guides import postbattle_guides
from apps.battles.services.postbattle.underdog import underdog_bonus, underdog_xp
from apps.warbands.models import Henchman, HenchmenGroup, Hero, Warband

from .battle_support import BattleTestCase


class UnderdogTableTests(SimpleTestCase):
    def test_the_table_at_its_edges(self):
        edges = {0: 0, 50: 0, 51: 1, 75: 1, 76: 2, 100: 2, 101: 3, 150: 3, 151: 4, 300: 4, 301: 5, 900: 5}
        self.assertEqual({gap: underdog_bonus(gap) for gap in edges}, edges)

    def test_a_multiplayer_game_measures_from_the_strongest_opponent(self):
        ratings = {1: 100, 2: 180, 3: 300}
        self.assertEqual([underdog_xp(ratings, warband) for warband in (1, 2, 3)], [4, 3, 0])

    def test_nothing_without_a_rating_or_an_opponent(self):
        self.assertEqual(underdog_xp({1: 100}, 1), 0)
        self.assertEqual(underdog_xp({2: 400}, 1), 0)


class UnderdogSuggestionTests(BattleTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.abbess = Hero.objects.create(warband=self.warband, name="Abbess", unit_type="Matriarch")
        self.rat = Hero.objects.create(warband=self.rival, name="Rat", unit_type="Assassin")
        group = HenchmenGroup.objects.create(warband=self.warband, name="Novices", unit_type="Novice")
        self.novice = Henchman.objects.create(group=group, name="Gerta")
        self.a, self.r, self.n = f"hero:{self.abbess.id}", f"hero:{self.rat.id}", f"henchman:{self.novice.id}"

    def declare(self, user: Any, battle_id: int, rating: int) -> None:
        self.ok(self.post_as(user, self.url(battle_id, "config"), {"declared_rating": rating}))

    def fight(self, ratings: dict[Any, int], units: dict[Any, list[str]]) -> int:
        """An ended battle the players went into with these ratings, each in his post battle."""
        battle_id = self.to_prebattle([user for user in units if user is not self.player])
        for user, keys in units.items():
            self.select(user, battle_id, keys)
            if user in ratings:
                self.declare(user, battle_id, ratings[user])
            self.ok(self.post_as(user, self.url(battle_id, "ready"), {"ready": True}))
        self.ok(self.post_as(self.player, self.url(battle_id, "start")))
        return battle_id

    def reasons(self, user: Any, battle_id: int, key: str) -> list[tuple[str, int]]:
        state = self.ok(self.get_as(user, self.url(battle_id, "state") + "?view=postbattle")).data
        return [(reason["label"], reason["xp"]) for reason in state["suggested_postbattle"]["unit_results"][key]["reasons"]]  # fmt: skip

    def test_the_lower_rated_warbands_warriors_are_suggested_it(self):
        battle_id = self.fight(
            {self.player: 100, self.viewer: 200}, {self.player: [self.a, self.n], self.viewer: [self.r]}
        )
        self.finish(battle_id, [self.rival])

        self.assertEqual(self.reasons(self.player, battle_id, self.a), [("survived", 1), ("underdog", 2)])
        self.assertEqual(self.reasons(self.player, battle_id, self.n), [("survived", 1), ("underdog", 2)])
        self.assertEqual(self.reasons(self.viewer, battle_id, self.r), [("survived", 1)])

    def test_the_rating_is_kept_as_the_battle_started(self):
        battle_id = self.fight({self.player: 100, self.viewer: 260}, {self.player: [self.a], self.viewer: [self.r]})
        self.declare(self.player, battle_id, 255)  # a later change moves nothing
        self.finish(battle_id, [])

        self.assertEqual(self.participant(battle_id, self.player).start_rating, 100)
        self.assertEqual(self.reasons(self.player, battle_id, self.a), [("survived", 1), ("underdog", 4)])

    def test_an_undeclared_rating_is_the_warband_as_it_stands(self):
        battle_id = self.fight({self.viewer: 200}, {self.player: [self.a, self.n], self.viewer: [self.r]})

        self.assertEqual(self.participant(battle_id, self.player).start_rating, 10)  # two models at 5
        self.finish(battle_id, [])
        self.assertEqual(self.reasons(self.player, battle_id, self.a), [("survived", 1), ("underdog", 4)])

    def test_a_campaign_with_it_off_suggests_none(self):
        self.campaign_settings.underdog_experience = False
        self.campaign_settings.save(update_fields=["underdog_experience"])
        battle_id = self.fight({self.player: 100, self.viewer: 500}, {self.player: [self.a], self.viewer: [self.r]})
        self.finish(battle_id, [])

        self.assertEqual(self.reasons(self.player, battle_id, self.a), [("survived", 1)])

    def test_multiplayer_compares_with_the_highest_rated_warband(self):
        Warband.objects.create(campaign=self.campaign, user=self.manager, name="Crows")
        battle_id = self.fight(
            {self.player: 100, self.viewer: 160, self.manager: 280},
            {self.player: [self.a], self.viewer: [self.r], self.manager: []},
        )
        self.finish(battle_id, [])

        self.assertEqual(self.reasons(self.player, battle_id, self.a), [("survived", 1), ("underdog", 4)])
        self.assertEqual(self.reasons(self.viewer, battle_id, self.r), [("survived", 1), ("underdog", 3)])

    def test_the_post_battle_reads_keep_their_budgets(self):
        """The suggestions read every player's rating from the participants they already read: the state read's 9
        queries and the guides' 6 are what they were before it, on or off."""
        battle_id = self.fight({self.player: 100, self.viewer: 200}, {self.player: [self.a], self.viewer: [self.r]})
        self.ok(self.finish_mine(self.player, battle_id, "won"))
        url = self.url(battle_id, "state") + "?view=postbattle"
        self.client.force_authenticate(user=self.player)
        self.ok(self.client.get(url))  # the first read marks him seen
        for underdog in (True, False):
            self.campaign_settings.underdog_experience = underdog
            self.campaign_settings.save(update_fields=["underdog_experience"])
            with self.assertNumQueries(9):
                self.ok(self.client.get(url))
            battle = Battle.objects.get(id=battle_id)
            with self.assertNumQueries(6):
                guides = postbattle_guides(battle)
            self.assertEqual(
                guides.suggested[self.player.id]["unit_results"][self.a]["xp_earned"], 3 if underdog else 1
            )
