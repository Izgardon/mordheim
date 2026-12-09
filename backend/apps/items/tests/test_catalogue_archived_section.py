"""Settings → Archived (William, 9 Dec 2026: "a campaigns setting section called archived that shows (if one exists) a
dropdown for each type (items, skills etc) with the archived things underneath to be restored from").

`GET campaigns/<id>/catalogue/archived/` answers the campaign's archived entries and the book entries it removed,
grouped by kind in the registry's order, only the kinds holding something, in one query after the membership's
whatever the kinds and entries. Every member reads it (`archived_catalogue`), an archived campaign's too; a workshop
keeps no archive (403 `workshop_no_archive`, apps/workshop/tests/test_catalogue.py). Restore stays each kind's own
`restore/` (test_catalogue_archive.py).
"""

from typing import Any

from django.utils import timezone

from apps.campaigns.models import Campaign
from apps.core.catalogue.archived import ARCHIVED_KINDS, LABELS
from apps.core.models import CatalogueRemoval
from apps.items.models import Item
from apps.scenarios.models import Scenario

from .catalogue_support import BESTIARY, ITEMS, KINDS, SKILLS, SPELLS, CatalogueTestCase, make_beast, make_entry

QUERIES = 2  # the membership, then every kind's archive in one UNION


class ArchivedSectionTestCase(CatalogueTestCase):
    def archived(self, user: Any = None) -> Any:
        return self.get_as(user or self.player, self.url("catalogue/archived/"))

    def kinds(self) -> list[dict[str, Any]]:
        response = self.archived()
        self.assertEqual(response.status_code, 200, response.data)
        return list(response.json()["kinds"])

    def remove(self, kind: Any, entry: Any) -> None:
        CatalogueRemoval.objects.create(campaign=self.campaign, kind=kind.key, entry_id=entry.id)


class GroupingTests(ArchivedSectionTestCase):
    def test_nothing_archived_answers_no_kinds(self):
        self.assertEqual(self.kinds(), [])

    def test_each_kind_holding_something_in_the_registrys_order_with_its_entries_by_name(self):
        Scenario.objects.create(name="Lost Ford", campaign=self.campaign, archived_at=timezone.now())
        make_entry(SKILLS, "Ambush", campaign=self.campaign, archived_at=timezone.now())
        charm = make_entry(ITEMS, "Charm", campaign=self.campaign, type="Miscellaneous", archived_at=timezone.now())
        self.remove(SPELLS, self.lifestealer[1])
        self.remove(ITEMS, self.book_axe)

        kinds = self.kinds()

        self.assertEqual(
            [(group["kind"], group["label"], group["lists"]) for group in kinds],
            [
                ("items", "Wargear", ["items"]),
                ("skills", "Skills", ["skills", "skill_groups"]),
                ("spells", "Spells", ["spells"]),
                ("scenarios", "Scenarios", ["scenarios"]),
            ],
        )
        items = kinds[0]["entries"]
        self.assertEqual([(entry["id"], entry["name"], entry["line"], entry["book"]) for entry in items], [(self.book_axe.id, "Axe", "Weapon", True), (charm.id, "Charm", "Miscellaneous", False)])  # fmt: skip
        self.assertTrue(all(entry["archived_at"] for group in kinds for entry in group["entries"]))
        self.assertEqual(kinds[1]["entries"][0]["line"], "")  # a skill has no type
        self.assertEqual(kinds[2]["entries"][0]["line"], "Necromancy (Restless Dead)")

    def test_live_entries_versions_and_other_campaigns_archives_are_left_out(self):
        make_entry(SKILLS, "Live", campaign=self.campaign)
        make_entry(SKILLS, "Version", campaign=self.campaign, replaces=self.infiltration[0])
        make_entry(SKILLS, "Far off", campaign=self.elsewhere, archived_at=timezone.now())
        CatalogueRemoval.objects.create(campaign=self.elsewhere, kind=SKILLS.key, entry_id=self.infiltration[1].id)

        self.assertEqual(self.kinds(), [])

    def test_a_beasts_animal_item_comes_back_with_its_beast_and_is_not_listed_alone(self):
        beast = make_beast("Rat Swarm", campaign=self.campaign, archived_at=timezone.now())
        Item.objects.filter(bestiary_entry=beast).update(archived_at=timezone.now())

        self.assertEqual([(group["kind"], [e["name"] for e in group["entries"]]) for group in self.kinds()], [(BESTIARY.key, ["Rat Swarm"])])  # fmt: skip

    def test_restoring_an_entry_takes_it_off_the_list(self):
        ambush = make_entry(SKILLS, "Ambush", campaign=self.campaign, archived_at=timezone.now())
        self.remove(ITEMS, self.book_axe)

        self.post_as(self.player, f"{SKILLS.detail_url(ambush.id)}restore/")
        self.post_as(self.player, f"{ITEMS.detail_url(self.book_axe.id)}restore/", {"campaign_id": self.campaign.id})

        self.assertEqual(self.kinds(), [])

    def test_every_kind_with_an_archive_has_a_label(self):
        self.assertEqual({kind.key for kind in ARCHIVED_KINDS}, set(LABELS))


class BudgetTests(ArchivedSectionTestCase):
    def archive_every_kind(self, label: str) -> None:
        for kind in KINDS:
            make_entry(kind, f"{label} archived {kind.key}", campaign=self.campaign, archived_at=timezone.now())
            self.remove(kind, make_entry(kind, f"{label} removed {kind.key}"))
        Scenario.objects.create(name=f"{label} scenario", campaign=self.campaign, archived_at=timezone.now())

    def test_the_read_costs_two_queries_however_many_kinds_and_entries(self):
        with self.assertNumQueries(QUERIES):
            self.assertEqual(self.archived().status_code, 200)
        self.archive_every_kind("First")
        with self.assertNumQueries(QUERIES):
            self.assertEqual(len(self.archived().json()["kinds"]), len(KINDS) + 1)
        self.archive_every_kind("Second")
        with self.assertNumQueries(QUERIES):
            kinds = self.archived().json()["kinds"]
        self.assertEqual({len(group["entries"]) for group in kinds}, {4, 2})  # two archived and two removed a kind


class AccessTests(ArchivedSectionTestCase):
    def test_every_member_reads_it_an_outsider_never(self):
        make_entry(SKILLS, "Ambush", campaign=self.campaign, archived_at=timezone.now())
        self.revoke(self.player, "edit_catalogue")
        for user in (self.player, self.admin, self.owner):
            with self.subTest(user=user.first_name):
                self.assertEqual(self.archived(user).status_code, 200)
        self.assertEqual(self.archived(self.outsider).status_code, 404)
        self.client.force_authenticate(user=None)
        self.assertEqual(self.client.get(self.url("catalogue/archived/")).status_code, 401)

    def test_an_archived_campaign_still_shows_its_archive(self):
        make_entry(SKILLS, "Ambush", campaign=self.campaign, archived_at=timezone.now())
        Campaign.objects.filter(id=self.campaign.id).update(archived_at=timezone.now())

        self.assertEqual([group["kind"] for group in self.kinds()], [SKILLS.key])
