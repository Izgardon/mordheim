"""Who plays whom, the pure part (services/pairings.py; William, 3 Dec 2026: "It should take everyone into account and
consider multiplayer battles as well."): the costs, the starter's best games, the full round and the server's words."""

from itertools import combinations

from django.test import SimpleTestCase

from apps.battles.services import pairings
from apps.battles.services.pairings import (
    FIGHTING,
    INVITED,
    POST,
    PREBATTLE,
    Side,
    best_for,
    full_round,
    game_cost,
    game_lines,
    pairings_payload,
    side_lines,
)


def side(warband_id: int, rating: int = 100, games: int = 0, state: str = "ready", battle: str = "") -> Side:
    return Side(
        warband_id=warband_id,
        user_id=warband_id * 10,
        player=f"P{warband_id}",
        warband=f"W{warband_id}",
        type_name="Reiklanders",
        rating=rating,
        games=games,
        state=state,
        battle=battle,
    )


def met(*pairs: tuple[int, int, int]) -> dict[frozenset[int], int]:
    return {frozenset((first, second)): count for first, second, count in pairs}


def ids(games: list[tuple[Side, ...]]) -> list[list[int]]:
    return [[entry.warband_id for entry in game] for game in games]


class CostTests(SimpleTestCase):
    def test_a_game_costs_its_rating_steps_and_rematches(self):
        game = (side(1, rating=100), side(2, rating=150))
        self.assertEqual(game_cost(game, {}), 2.0)  # 50 apart: two steps of 25
        self.assertEqual(game_cost(game, met((1, 2, 2))), 8.0)  # and 3 for each of two games played

    def test_a_bigger_game_counts_its_spread_and_every_pair(self):
        game = (side(1, rating=100), side(2, rating=110), side(3, rating=125))
        self.assertEqual(game_cost(game, met((1, 3, 1), (2, 3, 1))), 1.0 + 6.0)


class YourBestTests(SimpleTestCase):
    def test_the_closest_rating_comes_first(self):
        sides = [side(1, 100), side(2, 180), side(3, 110), side(4, 140)]
        self.assertEqual(ids(best_for(sides[0], sides, {}, size=2, limit=5)), [[1, 3], [1, 4], [1, 2]])

    def test_rematches_come_last(self):
        sides = [side(1), side(2), side(3)]
        self.assertEqual(ids(best_for(sides[0], sides, met((1, 2, 1)), size=2, limit=5)), [[1, 3], [1, 2]])

    def test_whoever_is_behind_plays_first(self):
        sides = [side(1, games=3), side(2, rating=110, games=3), side(3, rating=140, games=1)]
        # 40 rating apart (1.6) but two games behind (-4) beats 10 apart (0.4)
        self.assertEqual(ids(best_for(sides[0], sides, {}, size=2, limit=5)), [[1, 3], [1, 2]])

    def test_someone_not_ready_drops_and_someone_fighting_drops_further(self):
        sides = [side(1), side(2, state=FIGHTING), side(3, state=POST), side(4, rating=160)]
        self.assertEqual(ids(best_for(sides[0], sides, {}, size=2, limit=5)), [[1, 4], [1, 3], [1, 2]])

    def test_the_best_three_and_four_player_games(self):
        sides = [side(1, 100), side(2, 300), side(3, 105), side(4, 110), side(5, 200)]
        self.assertEqual(ids(best_for(sides[0], sides, {}, size=3, limit=1)), [[1, 3, 4]])
        self.assertEqual(ids(best_for(sides[0], sides, {}, size=4, limit=1)), [[1, 3, 4, 5]])


class FullRoundTests(SimpleTestCase):
    def test_everyone_is_paired_by_rating(self):
        sides = [side(1, 100), side(2, 200), side(3, 105), side(4, 210)]
        self.assertEqual(sorted(map(sorted, ids(full_round(sides, {})))), [[1, 3], [2, 4]])

    def test_a_pairing_without_rematches_wins_over_closer_ratings(self):
        sides = [side(1, 100), side(2, 105), side(3, 150), side(4, 155)]
        rematches = met((1, 2, 2), (3, 4, 2))
        self.assertEqual(sorted(map(sorted, ids(full_round(sides, rematches)))), [[1, 3], [2, 4]])

    def test_an_odd_one_out_joins_a_three_player_game(self):
        sides = [side(1, 100), side(2, 102), side(3, 300), side(4, 305), side(5, 104)]
        self.assertEqual(sorted(map(sorted, ids(full_round(sides, {})))), [[1, 2, 5], [3, 4]])

    def test_three_warbands_are_one_game_and_one_is_none(self):
        self.assertEqual(ids(full_round([side(1), side(2), side(3)], {})), [[1, 2, 3]])
        self.assertEqual(full_round([side(1)], {}), [])

    def test_whoever_is_behind_is_listed_first(self):
        sides = [side(1, 100, games=4), side(2, 100, games=4), side(3, 300, games=1), side(4, 300, games=4)]
        self.assertEqual(ids(full_round(sides, {}))[0], [3, 4])

    def test_a_large_campaign_is_paired_greedily_and_still_takes_everyone(self):
        sides = [side(n, rating=100 + 7 * n, games=n % 3) for n in range(1, pairings.EXACT_UP_TO + 4)]  # 19
        games = full_round(sides, {})
        everyone = sorted(entry.warband_id for game in games for entry in game)
        self.assertEqual(everyone, [entry.warband_id for entry in sides])
        self.assertEqual(sorted(len(game) for game in games), [2] * 8 + [3])

    def test_the_exact_search_is_never_worse_than_the_greedy_one(self):
        sides = [side(n, rating=(n * 37) % 120 + 80) for n in range(1, 10)]
        rematches = {frozenset(pair): (sum(pair) % 3) for pair in combinations(range(1, 10), 2)}
        cost = lambda games: sum(game_cost(game, rematches) for game in games)  # noqa: E731
        greedy = [tuple(sides[index] for index in game) for game in pairings._greedy(sides, rematches)]
        self.assertLessEqual(cost(full_round(sides, rematches)), cost(greedy))


class WordsTests(SimpleTestCase):
    def test_a_warbands_lines(self):
        self.assertEqual(side_lines(side(1, games=1), most=3), ["Behind by 2 games"])
        self.assertEqual(side_lines(side(1, games=2), most=3), ["Behind by 1 game"])
        self.assertEqual(side_lines(side(1, games=3, state=PREBATTLE, battle="Battle 6"), most=3), ["In Battle 6"])
        self.assertEqual(side_lines(side(1, games=3, state=INVITED, battle="Battle 6"), most=3), ["Invited to Battle 6"])  # fmt: skip
        self.assertEqual(
            side_lines(side(1, games=3, state=POST, battle="Battle 6"), most=3), ["In the post battle of Battle 6"]
        )
        self.assertEqual(
            side_lines(side(1, games=3, state=FIGHTING, battle="Battle 7"), most=3),
            ["Fighting in Battle 7: can't be invited"],
        )

    def test_a_games_lines(self):
        names = {1: "You", 2: "Mira", 3: "Jon"}
        self.assertEqual(game_lines((side(1, 100), side(2, 112)), met((1, 2, 2)), names), ["12 rating apart", "Played twice already"])  # fmt: skip
        self.assertEqual(game_lines((side(1), side(2)), met((1, 2, 3)), names), ["Same rating", "Played 3 times already"])  # fmt: skip
        self.assertEqual(
            game_lines((side(1, 100), side(2, 140), side(3, 120)), met((1, 2, 1), (2, 3, 2)), names),
            ["Within 40 rating", "Played already: You and Mira, Mira and Jon (twice)"],
        )


class PayloadTests(SimpleTestCase):
    def test_yours_first_your_best_games_and_the_round(self):
        sides = [side(2, 110, games=2), side(1, 100, games=2), side(3, 130, games=1, state=FIGHTING, battle="Battle 3")]
        payload = pairings_payload(sides, {}, viewer_id=10)
        self.assertEqual(payload["you"], 1)
        self.assertEqual([row["player"] for row in payload["warbands"]], ["You", "P2", "P3"])
        self.assertEqual(payload["warbands"][2]["can_invite"], False)
        self.assertEqual(payload["warbands"][2]["ready"], False)
        self.assertEqual(payload["warbands"][2]["lines"], ["Behind by 1 game", "Fighting in Battle 3: can't be invited"])  # fmt: skip
        self.assertEqual([game["warband_ids"] for game in payload["yours"]], [[1, 2], [1, 3], [1, 2, 3]])
        self.assertEqual(payload["round"], [{"warband_ids": [1, 3, 2], "lines": ["Within 30 rating"], "yours": True}])

    def test_a_reader_without_a_warband_still_sees_the_round(self):
        payload = pairings_payload([side(1), side(2)], {}, viewer_id=999)
        self.assertEqual((payload["you"], payload["yours"]), (None, []))
        self.assertEqual(payload["round"], [{"warband_ids": [1, 2], "lines": ["Same rating"], "yours": False}])
