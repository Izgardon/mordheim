"""A unit payload's `taken_out`: how many he has taken out of action (heroes and hired swords; a henchman's is on his
member row), from battle_kill as soon as his player leaves the fight (battles/services/taken_out.py)."""

from typing import Any, ClassVar

from apps.battles.services.taken_out import counted_kills
from apps.warbands.units.kinds import UnitKindSpec


class TakenOutMixin:
    """Each payload declares `taken_out = serializers.SerializerMethodField()` itself, as DRF collects fields from
    serializer classes only."""

    kind: ClassVar[UnitKindSpec]

    def get_taken_out(self, unit: Any) -> int:
        """Read with his row (`UnitKindSpec.row_annotations`), else in one query."""
        found = getattr(unit, "taken_out", None)
        return int(found) if found is not None else counted_kills().filter(**{self.kind.killer: unit}).count()
