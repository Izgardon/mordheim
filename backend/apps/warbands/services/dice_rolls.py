"""A dice roll the table's roller logged (`dice_roll` in the warband log), told to the campaign's other members.

The log's payload is the client's own (`CLIENT_LOG_ENTRIES`), so only a roll that reads as one goes out: dice as the
rules write them ("2D6+1", "D66", "D100"), one whole value per die, a whole total, and what for cut to a line. The
warband's name, its player and its dice colour are the server's, never the payload's.
"""

import re
from typing import Any

from apps.realtime.services import send_dice_rolled
from apps.users.names import display_name
from apps.warbands.models import Warband
from apps.warbands.models.warband import DEFAULT_DICE_COLOR

DICE = re.compile(r"\A\d{0,2}D\d{1,3}([+-]\d{1,3})?\Z", re.IGNORECASE)
MAX_DICE = 30
MAX_REASON = 120


def _whole(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def roll_of(payload: dict[str, Any]) -> dict[str, Any] | None:
    """The roll a `dice_roll` payload holds, or None when it doesn't read as one."""
    dice, rolls, total = payload.get("dice"), payload.get("rolls"), payload.get("total")
    if not isinstance(dice, str) or not DICE.match(dice):
        return None
    if not isinstance(rolls, list) or not 0 < len(rolls) <= MAX_DICE or not all(_whole(face) for face in rolls):
        return None
    if not _whole(total):
        return None
    reason = payload.get("reason")
    return {
        "dice": dice.upper(),
        "rolls": rolls,
        "total": total,
        "reason": reason.strip()[:MAX_REASON] if isinstance(reason, str) else "",
    }


def announce_roll(warband: Warband, user: Any, payload: dict[str, Any], socket_id: str | None) -> bool:
    """`dice.rolled` to the warband's campaign once the log line commits, skipping the roller's socket. A workshop's
    warband has no table to tell, and a payload that isn't a roll tells nobody."""
    roll = roll_of(payload)
    if roll is None or warband.in_workshop:
        return False
    who = {"warband_id": warband.id, "warband": warband.name, "player": display_name(user)}
    return send_dice_rolled(warband.campaign_id, who | roll | {"dice_color": chosen_colour(warband)}, socket_id)


def chosen_colour(warband: Warband) -> str | None:
    """The warband's dice colour, or None for the model's default, which no screen sets: the dice take the
    theme's then."""
    colour = warband.dice_color or ""
    return None if colour.lower() == DEFAULT_DICE_COLOR else colour
