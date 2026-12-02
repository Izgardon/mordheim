"""When and where a unit died (the Hall of the Fallen): `died_at` and `died_in` follow `dead` on a hero, a henchmen
group, a hired sword and a henchman. A post battle's Dead result names its battle; a death set by hand (Edit) names
none; a unit brought back keeps neither."""

from typing import Any

from django.utils import timezone

DEATH_FIELDS = ["died_at", "died_in"]


def settle_death(row: Any, battle_id: int | None = None) -> list[str]:
    """Before a save: a unit that has just died gets the time and the battle (`battle_id`, None by hand), one alive
    again loses both. Answers the fields it changed, for a save that names its fields."""
    if row.dead and row.died_at is None:
        row.died_at, row.died_in_id = timezone.now(), battle_id
        return list(DEATH_FIELDS)
    if not row.dead and (row.died_at is not None or row.died_in_id is not None):
        row.died_at, row.died_in_id = None, None
        return list(DEATH_FIELDS)
    return []
