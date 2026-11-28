"""Unusual postbattle numbers warn, go ahead and are logged; only malformed data is refused (decision 9, SEC-10).

The thresholds are BATL-TWEAK-07's placeholders, to tune in PR C: over 10 XP for one unit, an amount above the
campaign's exploration chart, finds over 100 gc. How many exploration dice were rolled never warns (William, 28 Nov
2026: "it shouldnt really show at all as not that important").
"""

from typing import Any

from apps.exploration.chart import Chart

from .exploration import table_amount
from .warnings import Warning

UNUSUAL_XP = 10
UNUSUAL_FINDS_GOLD = 100


def _xp_warnings(unit_results: dict[str, dict[str, Any]]) -> list[Warning]:
    warnings: dict[str, Warning] = {}
    for unit_key, result in unit_results.items():
        xp = result.get("xp_earned", 0)
        if xp <= UNUSUAL_XP:
            continue
        name = result.get("group_name") if unit_key.startswith("henchman:") else None
        name = name or result.get("unit_name") or unit_key
        message = f"{name} earned {xp} XP in one battle."
        warnings.setdefault(message, {"code": "unusual_xp", "message": message, "unit_key": unit_key, "xp": xp})
    return list(warnings.values())


def _exploration_warnings(exploration: dict[str, Any], chart: Chart) -> list[Warning]:
    dice = exploration.get("dice_values") or []
    warnings: list[Warning] = []
    override = exploration.get("amount_override")
    if override is not None and override > table_amount(dice, chart):
        given = table_amount(dice, chart)
        message = f"{override} found, more than the exploration chart gives for these dice ({given})."
        warnings.append({"code": "unusual_exploration_amount", "message": message, "amount": override})
    return warnings


def unusual_value_warnings(postbattle: dict[str, Any], chart: Chart) -> list[Warning]:
    """The warnings for a normalised postbattle: answered with the draft and finalise, logged at finalise."""
    unit_results = postbattle.get("unit_results") or {}
    exploration = postbattle.get("exploration") or {}
    warnings = _xp_warnings(unit_results) + _exploration_warnings(exploration, chart)
    gold = (postbattle.get("finds") or {}).get("gold_crowns", 0)
    if gold > UNUSUAL_FINDS_GOLD:
        warnings.append({"code": "unusual_finds", "message": f"{gold} gc of finds in one battle.", "gold_crowns": gold})
    return warnings
