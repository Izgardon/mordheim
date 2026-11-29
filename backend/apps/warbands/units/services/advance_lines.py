"""A unit's advances as his card lists them (William, 29 Nov 2026: "only advances and only the advance they took
(strength, new skill etc), dont need the dice rolled or battle"): one line per entry of his `level_up_history`, in the
order he took them, "+1 Strength", "New skill: Step Aside", "Lad's got talent". A pick made later from the card fills
its advance's entry (`pick`, advance_picks.py); until then it reads "New skill" alone.
"""

from typing import Any

STATS = {
    "M": "Movement",
    "WS": "Weapon Skill",
    "BS": "Ballistic Skill",
    "S": "Strength",
    "T": "Toughness",
    "W": "Wound",
    "I": "Initiative",
    "A": "Attack",
    "Ld": "Leadership",
}
PICKED = {"Skill": "New skill", "Spell": "New spell", "Special": "New special"}
TALENT = "LGT"


def _line(entry: dict[str, Any], priest: bool) -> str | None:
    code, pick = entry.get("code"), entry.get("pick")
    if code in STATS:
        return f"+1 {STATS[code]}"
    if code == TALENT:
        return "Lad's got talent"
    if code in PICKED:
        what = "New prayer" if code == "Spell" and priest else PICKED[code]
        return f"{what}: {pick}" if pick else what
    label = entry.get("label")
    return str(label or code) if (label or code) else None


def advance_lines(history: Any, *, priest: bool = False) -> list[str]:
    """The lines for a unit's level-up history (a Priest's spells are prayers); anything malformed is left out."""
    entries = history if isinstance(history, list) else []
    return [line for entry in entries if isinstance(entry, dict) and (line := _line(entry, priest))]
