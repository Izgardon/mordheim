"""A ranged weapon's shot, as the battle's Ranged helper reads it (William, 10 Dec 2026: "only allow you to choose your
models that have a ranged weapon and then to try and get the strength of that ranged weapon as ranged attacks dont use
the models strength").

A weapon whose subtype is Ranged or Blackpowder carries `ranged` on its roster entry: its strength as the book prints
it, and what that reads as, a fixed number (`fixed`) or the user's Strength plus a step (`userPlus`, 0 for "As user").
Text that is neither ("Special", "Varies", "6 (under the hole), 3 in the area") leaves both null, and the helper says
nothing. A weapon that is both close combat and ranged ("As user/4" over "Close Combat/10\"") reads its ranged half.
"""

import re

RANGED_SUBTYPES = frozenset({"ranged", "blackpowder"})

_FIXED = re.compile(r"^\s*(\d+)\s*$")
_AS_USER = re.compile(r"^\s*as\s+user\s*(?:([+-])\s*(\d+))?\s*$", re.IGNORECASE)
_CLOSE_COMBAT = re.compile(r"close\s+combat", re.IGNORECASE)


def _ranged_half(strength: str, reach: str) -> str:
    """The strength of the ranged half of a weapon written "As user/4" with its range "Close Combat/10\"" (one part
    each); any other text as it is."""
    strengths = strength.split("/")
    reaches = reach.split("/")
    if len(strengths) < 2 or len(strengths) != len(reaches):
        return strength
    shooting = [part for part, at in zip(strengths, reaches, strict=True) if not _CLOSE_COMBAT.search(at)]
    return shooting[0] if len(shooting) == 1 else strength


def read_strength(strength: str, reach: str = "") -> dict:
    """What a ranged weapon's strength reads as: `fixed` (a number) or `userPlus` (the user's Strength plus it), else
    neither."""
    text = _ranged_half(strength, reach)
    fixed = _FIXED.match(text)
    if fixed:
        return {"fixed": int(fixed.group(1)), "userPlus": None}
    as_user = _AS_USER.match(text)
    if as_user:
        sign, step = as_user.groups()
        plus = int(step) * (-1 if sign == "-" else 1) if step else 0
        return {"fixed": None, "userPlus": plus}
    return {"fixed": None, "userPlus": None}


def ranged_shot(item) -> dict | None:
    """A roster item's `ranged`: its strength as printed and as read, or None for anything that isn't a ranged
    weapon."""
    if (item.type or "").strip().lower() != "weapon" or (item.subtype or "").strip().lower() not in RANGED_SUBTYPES:
        return None
    strength = (item.strength or "").strip()
    return {"strength": strength, **read_strength(strength, item.range or "")}
