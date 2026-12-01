"""overrides.json "item_subtypes": a subtype one source spells its own way -> the one we show (William, 25 Nov 2026:
merge the near-duplicates). The Grade 3 PDFs' "Missile" weapons are our Ranged, Mutiny in Marienburg's "Drug/Poison"
our Poisons and Drugs and its "Vehicle/Watercraft" our Vehicles, so every item of one kind sits under one subtype."""

from typing import Any


def merge_subtypes(items: list[dict[str, Any]], merges: dict[str, str]) -> None:
    """Give each item whose subtype `merges` names the subtype it merges into. A merge into a name that is itself
    merged away would leave a duplicate, so it stops the build."""
    chained = sorted(set(merges) & set(merges.values()))
    if chained:
        raise ValueError(f"overrides.json item_subtypes: {', '.join(chained)} is merged away and merged into")
    for item in items:
        merged = merges.get(item.get("subtype") or "")
        if merged:
            item["subtype"] = merged


MISCELLANEOUS = "Miscellaneous"


def file_miscellaneous(items: list[dict[str, Any]], decisions: dict[str, Any]) -> None:
    """overrides.json "miscellaneous_subtypes": the few subtypes every Miscellaneous item sits under, by name (William,
    1 Dec 2026: "We are in charge of the subs so come up with a few that would encapsulate them all as outside of
    single use they are just fluff"), in place of the sources' one-offs. An item named twice, a name that is no
    Miscellaneous item, or a Miscellaneous item named nowhere stops the build, so a new one is filed when it comes."""
    filed: dict[str, str] = {}
    for subtype, names in decisions.items():
        if subtype.startswith("_"):
            continue
        for name in names:
            if name in filed:
                raise ValueError(f"overrides.json miscellaneous_subtypes: {name} is under {filed[name]} and {subtype}")
            filed[name] = subtype
    misc = {item["name"]: item for item in items if item["type"] == MISCELLANEOUS}
    unknown, unfiled = sorted(set(filed) - set(misc)), sorted(set(misc) - set(filed))
    if unknown:
        raise ValueError(f"overrides.json miscellaneous_subtypes: no Miscellaneous item {', '.join(unknown)}")
    if unfiled:
        raise ValueError(f"overrides.json miscellaneous_subtypes: {', '.join(unfiled)} is under no subtype")
    for name, item in misc.items():
        item["subtype"] = filed[name]
