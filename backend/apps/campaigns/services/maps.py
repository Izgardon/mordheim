"""A campaign's map (William, 30 Nov 2026): read whole, and its picture, districts and roads written one at a time.
Its own rules (campaign rules of kind `map`, the legend's: William, 3 Dec 2026) are read with it and written through
the campaign rules' endpoints.

Every member reads it while the map is switched on; `manage_map` (owners and admins hold it) moves, adds, edits and
removes districts, joins and parts them, and picks or uploads the picture. A removed district is a soft delete: it
leaves the map and its roads stop being listed. Who holds one changes only through `district_holding.py`.
"""

from typing import Any

from django.contrib.postgres.expressions import ArraySubquery
from django.db import IntegrityError, transaction
from django.db.models import OuterRef, QuerySet
from django.db.models.functions import JSONObject
from django.utils import timezone

from ..errors import CampaignError
from ..models import IMAGE, MAP_RULE, Campaign, CampaignMap, CampaignMapConnection, CampaignMapDistrict, CampaignRule
from .map_layout import ensure_map

UNKNOWN_DISTRICT = "Pick two districts on this map."
SAME_DISTRICT = "A road joins two different districts."
NO_IMAGE = "Upload an image first."


def listed_districts(campaign_id: int) -> "QuerySet[CampaignMapDistrict]":
    """The districts on the map, by name, each with its holder and the holder's player (one query)."""
    rows = CampaignMapDistrict.objects.filter(campaign_id=campaign_id, removed_at__isnull=True)
    return rows.select_related("holder__user").order_by("name", "id")


def listed_connections(campaign_id: int) -> "QuerySet[CampaignMapConnection]":
    """The roads whose districts are both on the map (one query)."""
    return CampaignMapConnection.objects.filter(
        campaign_id=campaign_id, first__removed_at__isnull=True, second__removed_at__isnull=True
    ).order_by("id")


def map_of(campaign: Campaign) -> CampaignMap:
    """The campaign's map, made with the default layout if the map was switched on before it had one (one query
    when it exists)."""
    found = CampaignMap.objects.filter(campaign=campaign).first()
    return found if found is not None else ensure_map(campaign)


# a map rule as the campaign rules' endpoints answer it; a map rule never has a table (serializers/content.py)
RULE_COLUMNS = ("id", "campaign_id", "kind", "title", "body", "umbrella", "order")


def _rules_column() -> ArraySubquery:
    rows = CampaignRule.objects.filter(campaign_id=OuterRef("campaign_id"), kind=MAP_RULE).order_by("order", "id")
    return ArraySubquery(rows.values(entry=JSONObject(**{column: column for column in RULE_COLUMNS})))


def read_map(campaign: Campaign) -> tuple[CampaignMap, list[dict[str, Any]]]:
    """The campaign's map and its own rules in their order, read together in one query (the rules as one JSON array
    on the map's row); the default layout is copied in first when the map was switched on before it had one."""
    rows = CampaignMap.objects.filter(campaign=campaign).annotate(map_rules=_rules_column())
    found = rows.first()
    if found is None:
        ensure_map(campaign)
        found = rows.get()
    return found, [{**rule, "chart": None} for rule in getattr(found, "map_rules", None) or []]


def district_of(campaign_id: int, district_id: int) -> CampaignMapDistrict | None:
    return listed_districts(campaign_id).filter(id=district_id).first()


def set_background(found: CampaignMap, background: str) -> CampaignMap:
    """The picture behind the map: the app's art, plain parchment, or the uploaded image (which must exist)."""
    if background == IMAGE and not found.image_hash:
        raise CampaignError(NO_IMAGE, code="map_no_image", fields={"background": [NO_IMAGE]})
    found.background = background
    found.save(update_fields=["background", "updated_at"])
    return found


def create_district(campaign_id: int, validated: dict[str, Any]) -> CampaignMapDistrict:
    """A new district where it was placed, held by nobody."""
    return CampaignMapDistrict.objects.create(campaign_id=campaign_id, **validated)


def update_district(district: CampaignMapDistrict, validated: dict[str, Any]) -> CampaignMapDistrict:
    """The fields sent (a move sends x and y alone); never who holds it."""
    for field, value in validated.items():
        setattr(district, field, value)
    district.save(update_fields=[*validated, "updated_at"])
    return district


def remove_district(district: CampaignMapDistrict, by: Any) -> None:
    """Off the map (a soft delete): its roads stop being listed with it."""
    CampaignMapDistrict.objects.filter(id=district.id).update(removed_at=timezone.now(), removed_by=by)


def _pair(campaign_id: int, first_id: int, second_id: int) -> tuple[int, int]:
    if first_id == second_id:
        raise CampaignError(SAME_DISTRICT, code="map_same_district")
    found = listed_districts(campaign_id).filter(id__in=[first_id, second_id]).count()
    if found != 2:
        raise CampaignError(UNKNOWN_DISTRICT, code="map_district_unknown")
    low, high = sorted((first_id, second_id))
    return low, high


def connect(campaign_id: int, first_id: int, second_id: int) -> tuple[CampaignMapConnection, bool]:
    """The road between the two, made unless it is there already (then answered as it is, `made` False)."""
    low, high = _pair(campaign_id, first_id, second_id)
    road = CampaignMapConnection.objects.filter(first_id=low, second_id=high).first()
    if road is not None:
        return road, False
    try:
        with transaction.atomic():
            return CampaignMapConnection.objects.create(campaign_id=campaign_id, first_id=low, second_id=high), True
    except IntegrityError:  # made meanwhile by another request
        return CampaignMapConnection.objects.get(first_id=low, second_id=high), False


def connection_of(campaign_id: int, connection_id: int) -> CampaignMapConnection | None:
    return listed_connections(campaign_id).filter(id=connection_id).first()


def disconnect(road: CampaignMapConnection) -> None:
    """The road goes (a link row, not a record: nothing else points to it)."""
    road.delete()
