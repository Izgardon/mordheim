"""A unit's accolades as his payloads carry them: read with his row (`accolade_rows`, one column), so a roster or a
memorial adds no query however many units it lists (William, 3 Dec 2026; docs/plans/accolades.md).

`accolades` is one entry per code he holds, gold first, then the registry's order (rules.SHOWN_ORDER), each with how
many times he earned it and where: `[{code, count, earned: [{battle_id, battle_number, at}]}]`, oldest first. A
Seasoned that Veteran took the place of is left out.
"""

from collections import defaultdict
from typing import Any

from django.contrib.postgres.expressions import ArraySubquery
from django.db.models import OuterRef
from django.db.models.functions import JSONObject

from .models import UnitAccolade
from .rules import BY_CODE, SHOWN_ORDER


def held(**unit: Any) -> Any:
    """The accolades a unit holds (`hero_id=...`, an OuterRef for a column), in the order earned."""
    return UnitAccolade.objects.filter(replaced=False, **unit).order_by("earned_at", "id")


def accolade_rows(unit_field: str) -> ArraySubquery:
    """One column: the outer unit's accolades (`unit_field`: "hero_id", "henchman_id" or "hireling_id")."""
    rows = held(**{unit_field: OuterRef("pk")})
    entry = JSONObject(code="code", battle_id="battle_id", battle_number="battle__number", at="earned_at")
    return ArraySubquery(rows.values(json=entry))


def accolades_payload(rows: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    """The `accolade_rows` column as a payload carries it: one entry per code, gold first."""
    earned: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in rows or []:
        if row.get("code") in BY_CODE:
            earned[row["code"]].append(
                {"battle_id": row.get("battle_id"), "battle_number": row.get("battle_number"), "at": row.get("at")}
            )
    codes = sorted(earned, key=lambda code: SHOWN_ORDER[code])
    return [{"code": code, "count": len(earned[code]), "earned": earned[code]} for code in codes]


def unit_accolades(unit: Any, unit_field: str) -> list[dict[str, Any]]:
    """His accolades: read with his row, else in one query."""
    rows = getattr(unit, "accolade_rows", None)
    if rows is None:
        entry = JSONObject(code="code", battle_id="battle_id", battle_number="battle__number", at="earned_at")
        rows = list(held(**{unit_field: unit.pk}).values_list(entry, flat=True))
    return accolades_payload(rows)
