"""Who holds a map district (William, 30 Nov 2026): taken by a warband, or given up, as an encampment is.

Nothing is refused for game reasons: anyone takes one, whoever holds it now, and the answer warns when it was another
warband's. Each change writes a line in the log of every warband it touches, in the server's words, in one transaction
with the change; nothing else is applied.
"""

from typing import Any

from django.db import transaction

from apps.warbands.models import Warband
from apps.warbands.services import economy_log

from ..models import CampaignMapDistrict
from .encampment_holding import Change

FEATURE = "map"


def _warning(code: str, message: str) -> dict[str, str]:
    return {"code": code, "message": message}


def _ids(*warbands: Warband | None) -> list[int]:
    return sorted({warband.pk for warband in warbands if warband is not None})


def _locked(district: CampaignMapDistrict) -> CampaignMapDistrict:
    """The district as it now stands, locked for the change, with its holder."""
    return CampaignMapDistrict.objects.select_for_update(of=("self",)).select_related("holder").get(pk=district.pk)


def _log(warband: Warband, entry_type: str, district: CampaignMapDistrict, message: str, **more: Any) -> None:
    economy_log.write(warband, FEATURE, entry_type, {"district": district.name, "message": message, **more})


def take(district: CampaignMapDistrict, warband: Warband) -> Change:
    """The warband holds it now: logged on the taker and on the warband it was taken from."""
    with transaction.atomic():
        held = _locked(district)
        before = held.holder
        if before is not None and before.pk == warband.pk:
            return Change([_warning("district_held_already", f"{warband.name} holds {held.name} already.")])
        warnings = []
        if before is not None:
            warnings.append(_warning("district_taken_from", f"{before.name} held {held.name}."))
            _log(before, "lost", held, f"Lost {held.name} to {warband.name}.", to=warband.name)
        held.holder = warband
        held.save(update_fields=["holder", "updated_at"])
        taken = f"Took {held.name} from {before.name}." if before is not None else f"Took {held.name}."
        _log(warband, "taken", held, taken, **{"from": before.name if before is not None else None})
    return Change(warnings, _ids(before, warband))


def give_up(district: CampaignMapDistrict) -> Change:
    """Its holder lets it go: nobody holds it, and the holder's log says so."""
    with transaction.atomic():
        held = _locked(district)
        before = held.holder
        if before is None:
            return Change([_warning("district_not_held", f"Nobody holds {held.name}.")])
        _log(before, "given_up", held, f"Gave up {held.name}.")
        held.holder = None
        held.save(update_fields=["holder", "updated_at"])
    return Change([], _ids(before))
