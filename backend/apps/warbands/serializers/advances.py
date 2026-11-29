"""A unit payload's `advances`: the advances he took, in order, in the server's words (units/services/
advance_lines.py), read from his own row: no query."""

from typing import Any

from apps.warbands.units.services.advance_lines import advance_lines


class AdvancesMixin:
    """Each payload declares `advances = serializers.SerializerMethodField()` itself, as DRF collects fields from
    serializer classes only."""

    def get_advances(self, unit: Any) -> list[str]:
        return advance_lines(unit.level_up_history, priest=getattr(unit, "caster", "") == "Priest")
