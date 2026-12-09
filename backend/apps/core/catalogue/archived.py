"""Settings → Archived (William, 9 Dec 2026: "can we remove show archived in all the reference pages and just have a
campaigns setting section called archived that shows (if one exists) a dropdown for each type (items, skills etc)
with the archived things underneath to be restored from").

A campaign's archive is, for each kind with versions (kinds.py), its own entries archived because something still
held them and the book entries it removed (archive.py), less what Restore would refuse (`hooks.restorable`: a
beast's Animal item, which comes back with its beast, and a house rule's clone). Every kind is read in **one** query,
a UNION of one SELECT per kind, so the read costs the same however many kinds and entries there are. The answer
lists only the kinds holding something, in the registry's order, each named as its page is, with the lists its
Restore changes (`catalogue.changed`'s kinds, which the page marks stale) and its entries by name.
"""

from typing import Any

from django.db.models import CharField, Exists, F, IntegerField, OuterRef, Q, QuerySet, Subquery, Value
from django.db.models.functions import Coalesce

from apps.core.models import CatalogueRemoval

from .kinds import CATALOGUE_KINDS
from .payloads import WHEN
from .specs import CatalogueKindSpec

# each kind as its reference page (or Settings) names it
LABELS = {
    "items": "Wargear",
    "skills": "Skills",
    "skill_groups": "Skill groups",
    "spells": "Spells",
    "specials": "Specials",
    "races": "Races",
    "bestiary": "Bestiary",
    "hired_swords": "Hired swords",
    "dramatis_personae": "Dramatis personae",
    "warband_templates": "Warband lists",
    "exploration_charts": "Exploration charts",
    "plots": "Plots",
    "scenarios": "Scenarios",
}
ARCHIVED_KINDS: tuple[CatalogueKindSpec, ...] = tuple(kind for kind in CATALOGUE_KINDS.values() if kind.versioned)
COLUMNS = ("id", "name", "campaign_id", "sort", "line", "since")


def _has_type(kind: CatalogueKindSpec) -> bool:
    return any(field.name == "type" for field in kind.model._meta.concrete_fields)


def _archived_rows(kind: CatalogueKindSpec, sort: int, campaign_id: int) -> QuerySet[Any]:
    """The kind's archived and removed entries in the campaign, as the union's columns: `sort` the kind's place, `line`
    its type (blank for a kind without one), `since` when it was archived or removed."""
    manager = kind.model._default_manager
    ref = OuterRef("pk")
    removal = CatalogueRemoval.objects.filter(campaign_id=campaign_id, kind=kind.key, entry_id=ref)
    versioned = manager.filter(campaign_id=campaign_id, replaces_id=ref)
    own = Q(campaign_id=campaign_id, archived_at__isnull=False)
    book = Q(campaign__isnull=True) & Exists(removal) & ~Exists(versioned)
    line = F("type") if _has_type(kind) else Value("")
    rows = kind.hooks.restorable(manager.filter(own | book)).order_by()
    columns: QuerySet[Any] = rows.annotate(
        sort=Value(sort, output_field=IntegerField()),
        line=Coalesce(line, Value(""), output_field=CharField()),
        since=Coalesce("archived_at", Subquery(removal.values("removed_at")[:1])),
    ).values(*COLUMNS)
    return columns


def archived_by_kind(campaign_id: int) -> list[dict[str, Any]]:
    """The campaign's archive, kind by kind in the registry's order (only kinds holding something), each entry by name
    with its type, whether it is the book's (Restore names the campaign then) and since when: one query."""
    parts = [_archived_rows(kind, sort, campaign_id) for sort, kind in enumerate(ARCHIVED_KINDS)]
    rows = parts[0].union(*parts[1:], all=True).order_by("sort", "name", "id")
    kinds: dict[int, dict[str, Any]] = {}
    for row in rows:
        kind = ARCHIVED_KINDS[row["sort"]]
        group = kinds.setdefault(
            row["sort"], {"kind": kind.key, "label": LABELS[kind.key], "lists": list(kind.changed_lists), "entries": []}
        )
        group["entries"].append(
            {
                "id": row["id"],
                "name": row["name"],
                "line": row["line"],
                "book": row["campaign_id"] is None,
                "archived_at": WHEN.to_representation(row["since"]) if row["since"] else None,
            }
        )
    return list(kinds.values())
