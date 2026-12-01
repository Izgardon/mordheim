"""Robbed (William, 1 Dec 2026: "Yeah let's automate those"): "The warrior manages to escape, but all his weapons,
armour and equipment are lost." At the Injuries step's Next every item he carries leaves him through the warband's
item service (`take_unit_copies`, which keeps his save right), a mount too, since a mount is bought and carried as an
item like the rest; nothing goes to the stash. The page names what goes before Next and says to move it to the stash
first (a lossy action), and the warband log says what went, in the server's words.
"""

from collections import Counter
from typing import Any

from apps.warbands.services.unit_items import take_unit_copies
from apps.warbands.units.kinds import KINDS


def robbed_line(name: str, items: list[str]) -> str:
    if not items:
        return f"{name} was robbed, but carried nothing."
    listed = items[0] if len(items) == 1 else f"{', '.join(items[:-1])} and {items[-1]}"
    return f"{name} was robbed: lost {listed}."


def rob(unit_type: str, unit: Any, name: str) -> dict[str, Any]:
    """Take every item `unit` (a hero or hired sword) carries; the log entry saying what went."""
    kind = KINDS[unit_type]  # type: ignore[index]
    links: Any = kind.items.model._default_manager.filter(**{kind.parent_field: unit})
    rows = list(links.order_by("id").values_list("item_id", "material", "item__name"))
    counts = Counter((item_id, material) for item_id, material, _ in rows)
    for (item_id, material), count in counts.items():
        take_unit_copies(unit_type, unit, item_id, count, material)
    items = [item_name for _, _, item_name in rows]
    return {"unit_name": name, "items": items, "message": robbed_line(name, items)}
