"""Who may buy, hire or learn (the items rebuild): where a warband stands in a who-can list, the price row each item
offers it, and whether it can hire each hired sword and dramatis persona.

A list says whether it is for everyone and names warband types or groups, each included or excluded
(`models.types.WarbandAccess`). A warband reads it through its type, the types it counts as, and their groups
(`Buyer`). Where a price row names it:

1. a line naming its type or a type it counts as;
2. otherwise a line naming a group one of them is in, unless an excluded line names one of the types themselves:
   a named type is the most specific statement there is, so an exclusion naming a type shuts the buyer out of a
   group that lets it in ("the Skaven group, excluding Clan Eshin"), while an exclusion naming a group does not
   beat a line naming its type;
3. otherwise a row for everyone, unless an excluded line names one of its types or groups;
4. otherwise, for an item its own warband template list sells in its variant, every row of the item, ranked among
   themselves as step 1: a warband's own list is the strongest statement that it may buy the thing, whatever the
   rows name (William: the rows the Nehekharan arrows and the Sea Dragon Cloak name are another warband's; 8 Dec
   2026: "yes if on a list then available", the template editor's who-can reading its own lists so too);
5. otherwise the item is not usually available ("Not available for Skaven."): it can still be bought at its first row,
   with the reason.

An animal or a miscellaneous item a warband reaches as everyone does (step 3, no line naming any warband) is
`always_open`: the store offers it to any unit whatever his own list sells (William, 20 Nov 2026), while weapons and
armour stay his list's.

Among an item's rows a warband may use, the lowest step wins, then a row without a label (a "Brace" or "Skink heroes"
row is a variant, never the default), then the row naming the fewest warbands (the more specific), then the commonest,
the cheapest and the first. An item from a setting the campaign hasn't ticked is treated like step 5, the setting named
in the reason; a campaign's own item has no setting and is always in play there. A price row of its own setting (another
book's price for the item: Mutiny in Marienburg's, William, 27 Nov 2026) counts only while that setting is in play
(`in_play` read with the row); elsewhere the item reads as its other rows make it, as though the row weren't there. Restrictions warn, they never
block: `can_buy` and the reason are for the pages, purchases never read them.
"""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from typing import Any

from apps.warbands.models import Warband

from .types import types_of

SortKey = tuple[int, bool, int, int, int, int]


@dataclass(frozen=True)
class Buyer:
    """A warband as a who-can list reads it: its types (its own and those it counts as), their groups, and the name
    a reason gives it ("Not available for Skaven")."""

    type_ids: frozenset[int]
    group_ids: frozenset[int]
    name: str
    sells: frozenset[int] = frozenset()  # the items its own template list sells in its variant (step 4)


def buyer_of(warband: Warband) -> Buyer:
    """The warband's types and groups (read with its types: `types_of`)."""
    own, counts_as = types_of(warband)
    types = [row for row in (own, *counts_as) if row is not None]
    groups = {group for row in types for group in getattr(row, "group_ids", None) or []}
    return Buyer(frozenset(row.pk for row in types), frozenset(groups), own.name if own else "this warband")


def _names_type(lines: Iterable[Any], buyer: Buyer, *, excluded: bool) -> bool:
    return any(line.warband_type_id in buyer.type_ids for line in lines if line.excluded == excluded)


def _names_group(lines: Iterable[Any], buyer: Buyer, *, excluded: bool) -> bool:
    return any(line.warband_group_id in buyer.group_ids for line in lines if line.excluded == excluded)


def step(for_everyone: bool, lines: Iterable[Any], buyer: Buyer) -> int | None:
    """Where a who-can list lets the buyer in (1 its type, 2 its group, 3 everyone), or None (not usually): a line
    naming its type, then an excluded line naming its type, then a line naming its group, then an excluded line
    naming its group, then everyone."""
    lines = list(lines)
    if _names_type(lines, buyer, excluded=False):
        return 1
    if _names_type(lines, buyer, excluded=True):
        return None
    if _names_group(lines, buyer, excluded=False):
        return 2
    if _names_group(lines, buyer, excluded=True):
        return None
    return 3 if for_everyone else None


def on_his_list(item: Any, sells: frozenset[int]) -> bool:
    """Whether a warband's own template list sells the item: its id, or the book id a campaign's version of it stands
    in for (a book template's lines name the book item)."""
    return item.pk in sells or getattr(item, "replaces_id", None) in sells


def _rank(row: Any, index: int, at: int) -> SortKey:
    named = sum(1 for line in row.warband_links.all() if not line.excluded)
    return (at, bool(row.label), named, row.rarity or 0, row.cost or 0, index)


def not_usually(buyer: Buyer) -> str:
    return f"Not available for {buyer.name}."


def out_of_play(setting: str) -> str:
    return f"{setting} isn't in this campaign."


# The types of item generally usable by anyone (William, 20 Nov 2026: "animals should generally appear in a units
# available store unless it is scoped to something and miscellaneous items too should show if they aren't scoped,
# as these are generally always usable and should be purchasable"). One of these whose rows name no warband at all
# is `always_open`, which the store shows beside a unit's own list; weapons and armour stay his list's.
ALWAYS_OPEN_TYPES = frozenset({"animal", "miscellaneous"})


def always_open(item: Any, at: int | None) -> bool:
    """Whether the store offers the item to any unit, whatever his own list sells: an animal or a miscellaneous item
    the buyer reaches as everyone does (step 3), so no row of it names a warband that shuts him in or out."""
    return at == 3 and str(item.type or "").strip().lower() in ALWAYS_OPEN_TYPES


@dataclass(frozen=True)
class Offer:
    """The price row an item offers a warband (`availability_id`), the other rows it may use (`options`, the chosen
    first), whether it can usually buy it, why not, whether the store offers it to any unit whatever his own
    list sells (`always_open`), and the items it counts as on a unit's own list (`counts_as`: Gromril Armour is
    Heavy Armour's, `offers.counts_as_ids`)."""

    item_id: int
    availability_id: int
    options: list[int]
    can_buy: bool
    reason: str
    always_open: bool = False
    counts_as: tuple[int, ...] = ()

    def payload(self) -> dict[str, Any]:
        return {
            "item_id": self.item_id,
            "availability_id": self.availability_id,
            "options": self.options,
            "can_buy": self.can_buy,
            "reason": self.reason,
            "always_open": self.always_open,
            "counts_as": list(self.counts_as),
        }


def offer(item: Any, buyer: Buyer, in_play: bool, setting: str) -> Offer | None:
    """The item's offer to the buyer (its price rows and their lines prefetched); None for an item with no rows."""
    every: Sequence[Any] = list(item.availabilities.all())
    if not every:
        return None
    rows = [row for row in every if getattr(row, "in_play", True)]
    usable = sorted(
        (_rank(row, index, at), row)
        for index, row in enumerate(rows)
        if (at := step(row.for_everyone, row.warband_links.all(), buyer)) is not None
    )
    if not usable and on_his_list(item, buyer.sells):
        usable = sorted((_rank(row, index, 1), row) for index, row in enumerate(rows))
    reasons = [] if usable else [not_usually(buyer)]
    # an item's setting is the first book that printed it, so a later book's list sells what an earlier one
    # introduced: his own list says he may have it, whatever its setting (William, 21 Nov 2026)
    if not in_play and not on_his_list(item, buyer.sells):
        reasons.append(out_of_play(setting))
    chosen = [row for _key, row in usable] or [(rows or every)[0]]
    at = usable[0][0][0] if usable else None
    open_now = not reasons and always_open(item, at)
    return Offer(item.pk, chosen[0].pk, [row.pk for row in chosen], not reasons, " ".join(reasons), open_now)


def access(entry: Any, buyer: Buyer, in_play: bool, setting: str) -> dict[str, Any]:
    """Whether the buyer can usually hire (or learn) the entry, and why not: `{id, can_hire, reason}`."""
    reasons = [] if step(entry.for_everyone, entry.warband_links.all(), buyer) else [not_usually(buyer)]
    if not in_play:
        reasons.append(out_of_play(setting))
    return {"id": entry.pk, "can_hire": not reasons, "reason": " ".join(reasons)}
