"""A roll looked up on a campaign chart: the dice it was rolled on, their total, and the result it lands on.

A result is written as the book writes it: one number ("7"), a span ("3-4", "11-15", "53-55"), or a floor ("10+").
A D66 is read tens then units, so its results are the numbers 11 to 66 and a span of them is a span of numbers. A
result that is a word ("Auto", "Five 1s") is never landed on, and neither is a total no result holds: the chart
answers none, and the player reads the chart.
"""

import re
from collections.abc import Iterable

from ..models import CampaignChartRow

# each die's sides, in the order the faces are sent: a D66's tens die, then its units die
DICE_SIDES: dict[str, tuple[int, ...]] = {
    "D3": (3,),
    "D6": (6,),
    "2D6": (6, 6),
    "3D6": (6, 6, 6),
    "D66": (6, 6),
    "D100": (100,),
}
RESULT = re.compile(r"^(\d+)\s*(?:([-–—])\s*(\d+)?|(\+))?$")


def roll_total(dice: str, faces: list[int]) -> int:
    """What the faces come to on `dice`: a D66's tens and units, else their sum. ValueError when they don't fit it."""
    sides = DICE_SIDES.get(dice)
    if sides is None:
        raise ValueError("This chart has no dice to roll.")
    if len(faces) != len(sides) or not all(1 <= face <= most for face, most in zip(faces, sides, strict=True)):
        raise ValueError(f"Send {len(sides)} {'die' if len(sides) == 1 else 'dice'} for a {dice}.")
    if dice == "D66":
        return faces[0] * 10 + faces[1]
    return sum(faces)


def result_bounds(result: str) -> tuple[int, int] | None:
    """The totals a result holds, lowest and highest ("10+" and "10-" run on); None for one that is a word."""
    match = RESULT.match(result.strip())
    if match is None:
        return None
    low = int(match.group(1))
    if match.group(4) or (match.group(2) and match.group(3) is None):
        return low, 10**6
    high = int(match.group(3)) if match.group(3) else low
    return min(low, high), max(low, high)


def row_for(rows: Iterable[CampaignChartRow], total: int) -> CampaignChartRow | None:
    """The first result holding `total`, in the chart's order (a book that prints a number twice reads the first)."""
    for row in rows:
        bounds = result_bounds(row.result)
        if bounds is not None and bounds[0] <= total <= bounds[1]:
            return row
    return None
