"""`prefetch_children`: one query hands every parent its children, read afterwards with no query of its own."""

from django.test import TestCase

from apps.core.prefetch import prefetch_children
from apps.items.models import Item, ItemAvailability


def item(name: str) -> Item:
    return Item.objects.create(name=name, type="Melee", strength="As user", range="Close", save_value="-")


class PrefetchChildrenTests(TestCase):
    def test_one_query_gives_each_parent_its_children_in_order(self):
        sword, axe, rope = item("Sword"), item("Axe"), item("Rope")
        late = ItemAvailability.objects.create(item=sword, cost=10)
        early = ItemAvailability.objects.create(item=sword, cost=5)
        axe_row = ItemAvailability.objects.create(item=axe, cost=5)
        parents = list(Item.objects.filter(pk__in=[sword.pk, axe.pk, rope.pk]).order_by("pk"))

        with self.assertNumQueries(1):
            children = prefetch_children(parents, "availabilities", ItemAvailability.objects.order_by("-cost"))
        with self.assertNumQueries(0):
            read = {parent.name: list(parent.availabilities.all()) for parent in parents}

        self.assertEqual(read, {"Sword": [late, early], "Axe": [axe_row], "Rope": []})
        self.assertEqual(len(children), 3)

    def test_no_parents_no_query(self):
        with self.assertNumQueries(0):
            self.assertEqual(prefetch_children([], "availabilities"), [])
