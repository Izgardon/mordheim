"""A unit payload's `accolades` (apps/accolades/reading.py): heroes and hired swords; a henchman's are on his member
row."""

from typing import Any, ClassVar

from apps.accolades.reading import unit_accolades
from apps.warbands.units.kinds import UnitKindSpec


class AccoladesMixin:
    """Each payload declares `accolades = serializers.SerializerMethodField()` itself, as DRF collects fields from
    serializer classes only."""

    kind: ClassVar[UnitKindSpec]

    def get_accolades(self, unit: Any) -> list[dict[str, Any]]:
        """Read with his row (`UnitKindSpec.row_annotations`), else in one query."""
        return unit_accolades(unit, f"{self.kind.key}_id")
