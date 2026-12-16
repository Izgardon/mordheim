"""A lighter `prefetch_related` for a read of hundreds of parents (the store's who-can: 510 items, 215 hirelings).

Django's prefetch builds a queryset for every parent to hold its children, cloning a query each time: for the
who-can read that cloning, not the database, was most of its 260 ms (the simulation of 16 Dec 2026). This reads the
children in the same one query, groups them by their foreign key and hands each parent its list where its related
manager looks first, so `parent.<related_name>.all()` answers the list with no query, as after a prefetch. Only
reading through `.all()` (iterating) is supported: the list is not a queryset.
"""

from collections import defaultdict
from collections.abc import Sequence
from typing import Any

from django.db.models import Model, QuerySet


def prefetch_children(parents: Sequence[Model], related_name: str, queryset: QuerySet[Any] | None = None) -> list[Any]:
    """Read the children of a reverse foreign key (`related_name`) for every parent in one query, in the queryset's
    order (the child model's own ordering when none is given), and give each parent its list; answers every child
    read, so a caller can prefetch the next level onto them."""
    if not parents:
        return []
    relation: Any = parents[0]._meta.get_field(related_name)
    rows = queryset if queryset is not None else relation.related_model._default_manager.all()
    children = list(rows.filter(**{f"{relation.field.name}__in": [parent.pk for parent in parents]}))
    by_parent: dict[Any, list[Any]] = defaultdict(list)
    for child in children:
        by_parent[getattr(child, relation.field.attname)].append(child)
    cache_name = relation.get_cache_name()
    for parent in parents:
        if not hasattr(parent, "_prefetched_objects_cache"):
            parent._prefetched_objects_cache = {}  # type: ignore[attr-defined]
        parent._prefetched_objects_cache[cache_name] = by_parent.get(parent.pk, [])  # type: ignore[attr-defined]
    return children
