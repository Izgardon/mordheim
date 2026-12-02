"""Underdogs, the rulebook's Experience (William, 2 Dec 2026): "When a warband fights against an enemy warband with a
higher rating, its warriors earn extra Experience points as shown on the table below."

The table, as the rulebook and Mutiny in Marienburg's and Border Town Burning's reference sheets print it: a gap of
0-50 gives none, 51-75 +1, 76-100 +2, 101-150 +3, 151-300 +4 and 301 or more +5. The gap is measured from the
warband's rating as the battle started to the highest-rated other warband in the game (multiplayer: the strongest
opponent), from `BattleParticipant.start_rating` (services/start_ratings.py), else the declared rating of a battle
started before it was kept. A campaign turns it off with `CampaignSettings.underdog_experience`; the post battle only
suggests it (postbattle/suggested.py), and the player changes it as any suggestion.
"""

from collections.abc import Iterable

from ...models import BattleParticipant

# (the largest gap, the bonus): a gap above the last is +5
UNDERDOG_TABLE = ((50, 0), (75, 1), (100, 2), (150, 3), (300, 4))
TOP_BONUS = 5


def underdog_bonus(gap: int) -> int:
    """The experience a rating gap gives: none at 50 or under, up to +5 above 300."""
    for most, bonus in UNDERDOG_TABLE:
        if gap <= most:
            return bonus
    return TOP_BONUS


def battle_ratings(participants: Iterable[BattleParticipant]) -> dict[int, int]:
    """Each warband's rating in the game by warband id: its start rating, else its declared one; a player who
    declined or left before the start, or has neither, is left out."""
    ratings = {}
    for entry in participants:
        if entry.status in BattleParticipant.LEFT_STATUSES:
            continue
        rating = entry.start_rating if entry.start_rating is not None else entry.declared_rating
        if rating is not None:
            ratings[entry.warband_id] = rating
    return ratings


def underdog_xp(ratings: dict[int, int], warband_id: int) -> int:
    """The bonus for `warband_id`'s warriors: by its gap to the highest-rated other warband; none when either is
    unknown."""
    mine = ratings.get(warband_id)
    others = [rating for warband, rating in ratings.items() if warband != warband_id]
    if mine is None or not others:
        return 0
    return underdog_bonus(max(others) - mine)
