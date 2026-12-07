"""Reading the warband log and the treasury: the server-side filters behind GET logs/ and trades/ (ECON-PERF-06)."""

from collections.abc import Sequence

from django.db.models import Q, QuerySet
from rest_framework.exceptions import ValidationError

from apps.warbands.models import LedgerAction, Warband, WarbandLog, WarbandTrade

from .ledger_manual import treasury_rows
from .ledger_names import parse_action
from .log_search import search_logs

# The Log tab's filters (William, 2 Dec 2026: "we have too many similar ones. items and loadout can be merged, can
# have a generic warband one for resources, map, dice roll, personnel and advance can be merged as well"): each groups
# the stored features it reads, in this order; a feature none names is a filter of its own, after them.
LOG_CATEGORIES: dict[str, tuple[str, ...]] = {
    "battle": ("battle",),
    "personnel": ("personnel", "advance"),
    "items": ("items", "loadout", "trading_action"),
    "trade": ("trade",),
    "warband": ("resources", "map", "dice_roll", "encampment", "location"),
}
CATEGORY_OF = {feature: category for category, features in LOG_CATEGORIES.items() for feature in features}


LOG_ORDERS = ("newest", "oldest")


def log_rows(warband: Warband, category: str | None, search: str | None = None) -> QuerySet[WarbandLog]:
    """The warband's log, of one filter (case-insensitive) when one is given: its category's features; with
    `search`, only the lines holding every word of it (log_search.py)."""
    logs = WarbandLog.objects.filter(warband=warband)
    name = (category or "").strip().lower()
    if name:
        wanted = Q()
        for feature in LOG_CATEGORIES.get(name, (name,)):
            wanted |= Q(feature__iexact=feature)
        logs = logs.filter(wanted)
    return search_logs(logs, search)


def log_order_oldest(value: str | None) -> bool:
    """`?order=oldest` (the Log tab's Oldest first), else newest first; 400 for another order."""
    order = (value or "newest").strip().lower()
    if order not in LOG_ORDERS:
        raise ValidationError({"order": ["Order the log by newest or oldest."]})
    return order == "oldest"


def log_features(warband: Warband) -> list[str]:
    """The filters the warband's log holds (the first page sends them), in LOG_CATEGORIES' order."""
    features = WarbandLog.objects.filter(warband=warband).values_list("feature", flat=True).distinct()
    held = {CATEGORY_OF.get(feature.lower(), feature.lower()) for feature in features}
    order = list(LOG_CATEGORIES)
    return sorted(held, key=lambda name: (order.index(name) if name in order else len(order), name))


def action_filter(values: Sequence[str]) -> list[LedgerAction]:
    """`?action=Buy,Sell` (repeatable, any case, older names too) as vocabulary actions; 400 for an unknown one."""
    names = [name for value in values for name in value.split(",") if name.strip()]
    actions = []
    for name in names:
        parsed = parse_action(name)
        if parsed is None:
            raise ValidationError({"action": [f"Unknown action: {name.strip()}."]})
        actions.append(parsed.action)
    return actions


def treasury_top_rows(warband: Warband, actions: Sequence[LedgerAction]) -> QuerySet[WarbandTrade]:
    """The treasury's top-level rows with their nested rows; with `actions`, only the rows of those actions and
    the headers with a nested row of one of them (each header keeps all its nested rows)."""
    rows = treasury_rows(warband).filter(parent__isnull=True)
    if actions:
        matching = WarbandTrade.objects.filter(warband=warband, action__in=actions)
        headers = matching.filter(parent__isnull=False).values("parent_id")
        rows = rows.filter(Q(action__in=actions) | Q(id__in=headers))
    return rows
