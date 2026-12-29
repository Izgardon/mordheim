"""The layout a campaign's map starts from (William, 30 Nov 2026): `catalogue_import/sources/campaign-maps/`, read in
place.

A campaign is given its map the first time the map is switched on (at creation, by its settings, or by a preset that
dictates it): the default layout's own rules (the map's legend: William, 3 Dec 2026, "the generic rules as pills above
the map", as campaign rules of kind `map`), its districts with their rules and the roads between them are copied in,
and from then on they are the campaign's to edit. A manager may reset the map to the layout again (`reset_map`), which
takes every district off the map (a soft delete, its holder with it), deletes the map's rules (rules are deleted, as
the campaign rules' DELETE does) and copies the layout in afresh.
"""

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from django.conf import settings as django_settings
from django.db import transaction
from django.utils import timezone

from ..models import (
    MAP_BACKGROUNDS,
    MAP_RULE,
    MAX_CAMPAIGN_RULE_TEXT,
    MAX_DISTRICT_RULE_TEXT,
    MAX_DISTRICT_RULE_TITLE,
    MAX_DISTRICT_RULES,
    Campaign,
    CampaignMap,
    CampaignMapConnection,
    CampaignMapDistrict,
    CampaignRule,
)

LAYOUTS = Path(django_settings.BASE_DIR) / "catalogue_import" / "sources" / "campaign-maps"
DEFAULT_LAYOUT = "mordheim"
LAYOUT_BACKGROUNDS = {key for key, _label in MAP_BACKGROUNDS} - {"image"}


class LayoutError(ValueError):
    """A layout file that can't be copied as it stands."""


def _rules(name: str, rows: Any) -> list[dict[str, str]]:
    if not isinstance(rows, list) or len(rows) > MAX_DISTRICT_RULES:
        raise LayoutError(f"{name}: rules should be a list of at most {MAX_DISTRICT_RULES} lines.")
    lines = []
    for row in rows:
        title, text = str(row.get("title", "")).strip(), str(row.get("text", "")).strip()
        if len(title) > MAX_DISTRICT_RULE_TITLE or len(text) > MAX_DISTRICT_RULE_TEXT or not (title or text):
            raise LayoutError(f"{name}: a rule line needs a title or a text, within their lengths.")
        lines.append({"title": title, "text": text})
    return lines


def _map_rules(rows: Any) -> list[dict[str, str]]:
    """The map's own rules: each a title (as a campaign rule's, at most 160), its text and an optional umbrella."""
    if not isinstance(rows, list):
        raise LayoutError("The map's rules should be a list.")
    rules = []
    for row in rows:
        title, text = str(row.get("title", "")).strip(), str(row.get("text", "")).strip()
        umbrella = str(row.get("umbrella", "")).strip()
        if not title or len(title) > 160 or len(text) > MAX_CAMPAIGN_RULE_TEXT or len(umbrella) > 120:
            raise LayoutError(f"A map rule needs a title, within its lengths ({title or 'a blank one'}).")
        rules.append({"title": title, "body": text, "umbrella": umbrella})
    return rules


def check_layout(data: Any) -> dict[str, Any]:
    """The layout as it will be copied: every district named once, placed inside the picture, and every road between
    two of them, once. Raises LayoutError naming what is wrong."""
    if not isinstance(data, dict) or data.get("background", "mordheim") not in LAYOUT_BACKGROUNDS:
        raise LayoutError("A layout is an object whose background is mordheim or plain.")
    districts, names = [], set()
    for row in data.get("districts", []):
        name = str(row.get("name", "")).strip()
        x, y = row.get("x"), row.get("y")
        if not name or name in names:
            raise LayoutError(f"Each district needs a name of its own ({name or 'a blank one'}).")
        if not all(isinstance(value, (int, float)) and 0 <= value <= 100 for value in (x, y)):
            raise LayoutError(f"{name}: x and y are percentages from 0 to 100.")
        names.add(name)
        districts.append({"name": name, "x": float(x), "y": float(y), "rules": _rules(name, row.get("rules", []))})
    roads = set()
    for pair in data.get("connections", []):
        if len(pair) != 2 or pair[0] == pair[1] or not set(pair) <= names:
            raise LayoutError(f"A connection joins two districts of the layout: {pair}.")
        road = tuple(sorted(pair))
        if road in roads:
            raise LayoutError(f"{road[0]} and {road[1]} are connected twice.")
        roads.add(road)
    return {
        "background": data.get("background", "mordheim"),
        "rules": _map_rules(data.get("rules", [])),
        "districts": districts,
        "connections": sorted(roads),
    }


@lru_cache(maxsize=4)
def read_layout(name: str = DEFAULT_LAYOUT, folder: Path = LAYOUTS) -> dict[str, Any]:
    """The layout file `name`.json, checked (read once per process)."""
    path = folder / f"{name}.json"
    return check_layout(json.loads(path.read_text(encoding="utf-8")))


def _copy_layout(campaign_id: int, layout: dict[str, Any], rules: bool = True) -> None:
    if rules:
        CampaignRule.objects.bulk_create(
            [
                CampaignRule(campaign_id=campaign_id, kind=MAP_RULE, order=place, **rule)
                for place, rule in enumerate(layout["rules"])
            ]
        )
    made = CampaignMapDistrict.objects.bulk_create(
        [CampaignMapDistrict(campaign_id=campaign_id, **district) for district in layout["districts"]]
    )
    ids = {district.name: district.pk for district in made}
    roads = [sorted((ids[a], ids[b])) for a, b in layout["connections"]]
    CampaignMapConnection.objects.bulk_create(
        [CampaignMapConnection(campaign_id=campaign_id, first_id=a, second_id=b) for a, b in roads]
    )


def ensure_map(campaign: Campaign) -> CampaignMap:
    """The campaign's map, made with the default layout copied in when it has none yet (in the caller's
    transaction); a campaign that has one keeps it as it is."""
    with transaction.atomic():
        layout = read_layout()
        found, made = CampaignMap.objects.get_or_create(
            campaign=campaign, defaults={"background": layout["background"]}
        )
        if made:
            _copy_layout(campaign.pk, layout)
    return found


def reset_map(campaign_id: int, by: Any, rules: bool = True) -> None:
    """Back to the default layout: every listed district is taken off (a soft delete: nobody holds it now, and its
    roads go) and the layout is copied in afresh, its map rules too unless `rules` is off: a `manage_map` holder who
    may not write the campaign's rules (`manage_campaign_rules`, staff) resets the districts and keeps the rules (the
    permissions audit, 29 Dec 2026). The picture behind it is left as it is."""
    with transaction.atomic():
        if rules:
            CampaignRule.objects.filter(campaign_id=campaign_id, kind=MAP_RULE).delete()
        CampaignMapDistrict.objects.filter(campaign_id=campaign_id, removed_at__isnull=True).update(
            removed_at=timezone.now(), removed_by=by
        )
        _copy_layout(campaign_id, read_layout(), rules=rules)
