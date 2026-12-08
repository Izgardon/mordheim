"""What the warband types a template serves can usually buy (the templates plan, phase 4: the Lists' Add an item), as
the store's who-can reads it for a warband (warbands/services/offers.py): any item can go on a list, and one they
can't usually buy shows the reason ("Not available for Night Watch."). An item the template's own lists sell, in any
variant, is one they may buy whatever its price rows name (`who_can.py` step 4; William, 8 Dec 2026: "yes if on a
list then available"), as the store has it for a warband of the template, so a line on the list warns no more."""

from dataclasses import replace
from typing import Any

from apps.warbands.models import WarbandType
from apps.warbands.services.offers import counts_as_sold, current_items, item_offers
from apps.warbands.services.types import with_group_names
from apps.warbands.services.who_can import Buyer

from ..models import WarbandTemplate
from .resolve import template_item_ids


def template_offers(template: WarbandTemplate, campaign_id: int) -> dict[str, Any]:
    """`{items: [{item_id, availability_id, options, can_buy, reason}]}` for a buyer of the template's types and their
    groups, selling what its lists sell (one query for the types, one for the lines, then the items' three)."""
    types = list(with_group_names(WarbandType.objects.filter(template_links__template=template)))
    groups = {group for row in types for group in getattr(row, "group_ids", None) or []}
    items = current_items(campaign_id)
    buyer = Buyer(frozenset(row.pk for row in types), frozenset(groups), template.name)
    buyer = replace(buyer, sells=counts_as_sold(items, template_item_ids(template.pk)))
    return {"items": item_offers(campaign_id, buyer, items)}
