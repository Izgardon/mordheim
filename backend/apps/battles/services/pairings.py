"""Who plays whom (William, 3 Dec 2026: "Who plays who could be good as a button/view in the battle modal when
initiating one. It should take everyone into account and consider multiplayer battles as well.").

A suggestion, never applied: the Start a battle dialog's view fills its opponents from one, and the player still
changes anything. Every active warband of the campaign is weighed (services/pairings_read.py reads them); this
module is the pure part, the scoring, the full round and the server's words.

A match-up's cost, lower is better (`game_cost`, then `opponent_cost` for each of the starter's opponents):

- rating: 1 a step of 25 rating between the highest and lowest warband in the game (`RATING_STEP`);
- rematches: 3 for every game two of its warbands have played together (`REMATCH`), so rematches come last;
- games played: 2 off for every game an opponent is behind the campaign's most played (`BEHIND`), so whoever is
  behind plays first (numbering.py's count, the overview's battle turn);
- availability: 4 for an opponent not Ready (in an open battle or his post battle: `BUSY`), 12 for one fighting a
  battle, who can't be invited at all (`FIGHTING_COST`, one_battle.py's `player_in_battle`). Warned, never left out.

The full round pairs everyone at the lowest total of `game_cost` (availability and games behind add the same
whatever the pairing), an odd one out joining a three-player game; its games are listed behind first.
"""

from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass
from functools import cache
from itertools import combinations
from math import inf

READY = "ready"
INVITED = "invited"
PREBATTLE = "prebattle"
POST = "post"
FIGHTING = "fighting"

RATING_STEP = 25
REMATCH = 3.0
BEHIND = 2.0
BUSY = 4.0
FIGHTING_COST = 12.0

YOUR_BEST = ((2, 5), (3, 1), (4, 1))  # the starter's list: his five best 1v1s, then his best three- and four-player
EXACT_UP_TO = 16  # the full round is searched whole up to this many warbands, then paired greedily

Met = Mapping[frozenset[int], int]  # the games each pair of warbands (by id) has played together
Game = tuple["Side", ...]


@dataclass(frozen=True)
class Side:
    """One warband in the pairings, with its player's state between battles."""

    warband_id: int
    user_id: int
    player: str
    warband: str
    type_name: str
    rating: int
    games: int
    state: str = READY
    battle: str = ""  # the battle his state is about: "Battle 6"


def met_count(met: Met, first: Side, second: Side) -> int:
    return met.get(frozenset((first.warband_id, second.warband_id)), 0)


def spread(game: Iterable[Side]) -> int:
    ratings = [side.rating for side in game]
    return max(ratings) - min(ratings)


def game_cost(game: Sequence[Side], met: Met) -> float:
    """What the game costs whoever plays it: its rating spread and its rematches."""
    rematches = sum(met_count(met, first, second) for first, second in combinations(game, 2))
    return spread(game) / RATING_STEP + REMATCH * rematches


def opponent_cost(side: Side, most: int) -> float:
    """What an opponent adds for the starter: off for each game he is behind, on while he isn't Ready."""
    waiting = FIGHTING_COST if side.state == FIGHTING else 0.0 if side.state == READY else BUSY
    return waiting - BEHIND * (most - side.games)


def starter_cost(you: Side, others: Sequence[Side], met: Met, most: int) -> float:
    return game_cost((you, *others), met) + sum(opponent_cost(side, most) for side in others)


def best_for(you: Side, sides: Sequence[Side], met: Met, *, size: int, limit: int) -> list[Game]:
    """The starter's best games of `size` warbands, best first (ties by the opponents' order in `sides`)."""
    most = max(side.games for side in sides)
    others = [side for side in sides if side.warband_id != you.warband_id]
    groups = list(combinations(others, size - 1))
    groups.sort(key=lambda group: starter_cost(you, group, met, most))  # stable: ties keep `sides`' order
    return [(you, *group) for group in groups[:limit]]


def full_round(sides: Sequence[Side], met: Met) -> list[Game]:
    """Everyone paired at the lowest total cost, an odd one out in a three-player game; behind first."""
    if len(sides) < 2:
        return []
    ordered = sorted(sides, key=lambda side: (side.games, side.warband_id))
    pairing = _exact if len(ordered) <= EXACT_UP_TO else _greedy
    games = [tuple(ordered[index] for index in game) for game in pairing(ordered, met)]
    return sorted(games, key=lambda game: (min(side.games for side in game), game_cost(game, met)))


def _costs(sides: Sequence[Side], met: Met) -> Callable[[tuple[int, ...]], float]:
    @cache
    def cost(indexes: tuple[int, ...]) -> float:
        return game_cost([sides[index] for index in indexes], met)

    return cost


def _exact(sides: Sequence[Side], met: Met) -> tuple[tuple[int, ...], ...]:
    """The cheapest split into pairs (and one trio for an odd count), searched whole over the remaining warbands."""
    cost = _costs(sides, met)

    @cache
    def best(left: frozenset[int], trio: bool) -> tuple[float, tuple[tuple[int, ...], ...]]:
        if not left:
            return (inf, ()) if trio else (0.0, ())
        first, *rest = sorted(left)
        options = []
        for second in rest:
            total, games = best(left - {first, second}, trio)
            options.append((cost((first, second)) + total, ((first, second), *games)))
        if trio:
            for second, third in combinations(rest, 2):
                total, games = best(left - {first, second, third}, False)
                options.append((cost((first, second, third)) + total, ((first, second, third), *games)))
        return min(options, key=lambda option: option[0], default=(inf, ()))

    return best(frozenset(range(len(sides))), len(sides) % 2 == 1)[1]


def _greedy(sides: Sequence[Side], met: Met) -> list[tuple[int, ...]]:
    """A large campaign: the warband furthest behind takes its cheapest partner, until three are left for a trio."""
    cost = _costs(sides, met)
    left = list(range(len(sides)))
    games: list[tuple[int, ...]] = []
    while left:
        if len(left) == 3:
            games.append(tuple(left))
            break
        first, *rest = left
        second = min(rest, key=lambda other: cost((first, other)))
        games.append((first, second))
        left = [index for index in rest if index != second]
    return games


# The server's words


def times(count: int) -> str:
    return {1: "once", 2: "twice"}.get(count, f"{count} times")


def games_word(count: int) -> str:
    return "1 game" if count == 1 else f"{count} games"


def state_line(side: Side) -> str | None:
    """Why he isn't Ready: "In Battle 6"; one fighting can't be invited at all."""
    return {
        FIGHTING: f"Fighting in {side.battle}: can't be invited",
        INVITED: f"Invited to {side.battle}",
        PREBATTLE: f"In {side.battle}",
        POST: f"In the post battle of {side.battle}",
    }.get(side.state)


def side_lines(side: Side, most: int) -> list[str]:
    behind = most - side.games
    lines = [f"Behind by {games_word(behind)}"] if behind > 0 else []
    waiting = state_line(side)
    return [*lines, waiting] if waiting else lines


def game_lines(game: Sequence[Side], met: Met, names: Mapping[int, str]) -> list[str]:
    """Its rating gap and its rematches: "12 rating apart", "Played twice already"; a bigger game's in one line,
    "Played already: You and Mira, Jon and Mira (twice)"."""
    gap = spread(game)
    if gap == 0:
        lines = ["Same rating"]
    else:
        lines = [f"{gap} rating apart" if len(game) == 2 else f"Within {gap} rating"]
    pairs = [(first, second, met_count(met, first, second)) for first, second in combinations(game, 2)]
    played = [(first, second, count) for first, second, count in pairs if count]
    if len(game) == 2 and played:
        lines.append(f"Played {times(played[0][2])} already")
    elif played:
        named = [
            f"{names[first.warband_id]} and {names[second.warband_id]}" + (f" ({times(count)})" if count > 1 else "")
            for first, second, count in played
        ]
        lines.append("Played already: " + ", ".join(named))
    return lines


def pairings_payload(sides: Sequence[Side], met: Met, viewer_id: int) -> dict:
    """The view's answer: every warband with its lines (yours first), your best games and a full round."""
    ordered = sorted(sides, key=lambda side: (side.user_id != viewer_id, side.player.lower(), side.warband_id))
    names = {side.warband_id: "You" if side.user_id == viewer_id else side.player for side in ordered}
    you = ordered[0] if ordered and ordered[0].user_id == viewer_id else None
    most = max((side.games for side in ordered), default=0)

    def game_payload(game: Game) -> dict:
        return {"warband_ids": [side.warband_id for side in game], "lines": game_lines(game, met, names)}

    yours = []
    if you is not None:
        for size, limit in YOUR_BEST:
            if len(ordered) >= size:
                yours += [game_payload(game) for game in best_for(you, ordered, met, size=size, limit=limit)]
    games = [_you_first(game, you) for game in full_round(ordered, met)]
    return {
        "you": you.warband_id if you else None,
        "warbands": [_side_payload(side, names[side.warband_id], most) for side in ordered],
        "yours": yours,
        "round": [{**game_payload(game), "yours": you in game} for game in games],
    }


def _you_first(game: Game, you: Side | None) -> Game:
    return tuple(sorted(game, key=lambda side: side != you))


def _side_payload(side: Side, name: str, most: int) -> dict:
    return {
        "warband_id": side.warband_id,
        "user_id": side.user_id,
        "player": name,
        "warband": side.warband,
        "type_name": side.type_name,
        "rating": side.rating,
        "games": side.games,
        "ready": side.state == READY,
        "can_invite": side.state != FIGHTING,
        "lines": side_lines(side, most),
    }
