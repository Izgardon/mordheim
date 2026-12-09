"""The public pages of shared warbands and lists (`GET public/warbands/<code>/`, `public/lists/<code>/`): read by
anyone with the code, signed in or not, with nothing private in them, in a fixed number of queries."""

import json
from typing import Any

from django.conf import settings
from django.utils import timezone

from apps.campaigns.models import Campaign
from apps.core.throttling import PUBLIC_SHARE_THROTTLE_CLASSES
from apps.warband_templates.models import (
    HERO,
    TemplateFighter,
    TemplateFighterList,
    TemplateFighterSpecial,
    TemplateListItem,
    TemplateRule,
    WarbandTemplate,
)
from apps.warbands.models import (
    Henchman,
    HenchmenGroup,
    HenchmenGroupItem,
    Hero,
    HeroItem,
    HeroSkill,
    HeroSpecial,
    HeroSpell,
    Hireling,
    HirelingItem,
    Warband,
)

from ..public_views import PublicListView, PublicWarbandView
from .support import KIT_COST, WorkshopTestCase, kit_out

# the warband and its workshop, each kind's roster and loadout, the item details, the summary's resources and cost,
# its rules and its list's names for items
WARBAND_QUERIES = 15
# the list and each of its parts (selectors.template_details)
LIST_QUERIES = 10


class PublicWarbandTests(WorkshopTestCase):
    def kitted(self) -> Any:
        row = self.make_warband(template_variant="reikland")
        kit_out(
            self.warband_of(row),
            human=self.human,
            axe=self.book_axe,
            sword=self.book_sword,
            skill=self.infiltration[0],
            special=self.large,
            spell=self.lifestealer[0],
        )
        return row

    def read(self, code: str) -> Any:
        self.client.logout()
        return self.client.get(f"/api/public/warbands/{code}/")

    def test_anyone_signed_out_reads_a_shared_warband(self) -> None:
        row = self.kitted()
        response = self.read(row["share_code"].lower())  # a code is read case-blind
        self.assertEqual(response.status_code, 200, response.data)
        body = response.data
        picked = ("kind", "share_code", "name", "warband_type", "cost", "unit_count")
        self.assertEqual(
            {key: body[key] for key in picked},
            {
                "kind": "warband",
                "share_code": row["share_code"],
                "name": "The Gilded Wagon",
                "warband_type": "Mercenaries",
                "cost": KIT_COST,
                "unit_count": self.get_as(self.player, f"/api/warbands/{row['id']}/summary/").data["unit_count"],
            },
        )
        self.assertIn({"title": "Hard Bargains", "description": "Haggle."}, body["rules"])
        hero = body["heroes"][0]
        self.assertEqual((hero["name"], hero["is_leader"], hero["fighter_key"]), ("Gunther", True, "captain"))
        self.assertEqual([item["name"] for item in hero["items"]], ["Axe"])
        self.assertEqual([skill["name"] for skill in hero["skills"]], [self.infiltration[0].name])
        self.assertEqual([spell["dc_change"] for spell in hero["spells"]], [-1])
        self.assertEqual([member["name"] for member in body["henchmen_groups"][0]["henchmen"]], ["Alpha", "Beta"])
        self.assertEqual([unit["name"] for unit in body["hirelings"]], ["Ogre"])
        self.assertEqual([unit["name"] for unit in body["heroes"]], ["Gunther"])  # the dead hero isn't shown

    def test_nothing_private_is_in_it(self) -> None:
        row = self.kitted()
        Warband.objects.filter(pk=row["id"]).update(backstory="Our secret plan.")
        text = json.dumps(self.read(row["share_code"]).data, default=str)
        for private in (self.player.email, self.player.username, "Grim.", "Our secret plan.", '"user_id"', '"notes"'):
            self.assertNotIn(private, text)
        body = self.read(row["share_code"]).data
        self.assertNotIn("id", body)
        self.assertNotIn("campaign_id", body)
        self.assertNotIn("warband_id", body["heroes"][0])
        self.assertNotIn("id", body["heroes"][0])

    def test_a_signed_in_readers_stale_token_is_never_read(self) -> None:
        row = self.kitted()
        response = self.client.get(
            f"/api/public/warbands/{row['share_code']}/", HTTP_AUTHORIZATION="Bearer not-a-token"
        )
        self.assertEqual(response.status_code, 200)

    def test_its_queries_dont_grow_with_its_roster(self) -> None:
        row = self.kitted()
        with self.assertNumQueries(WARBAND_QUERIES):
            self.read(row["share_code"])
        warband = self.warband_of(row)
        for index in range(4):
            hero = Hero.objects.create(warband=warband, name=f"More {index}", price=20, race=self.human)
            HeroItem.objects.create(hero=hero, item=self.book_sword, cost=10)
            HeroSkill.objects.create(hero=hero, skill=self.infiltration[0])
            HeroSpecial.objects.create(hero=hero, special=self.large)
            HeroSpell.objects.create(hero=hero, spell=self.lifestealer[0])
            group = HenchmenGroup.objects.create(warband=warband, name=f"Band {index}", price=25, race=self.human)
            Henchman.objects.create(group=group, name=f"Member {index}")
            HenchmenGroupItem.objects.create(henchmen_group=group, item=self.book_axe, cost=5)
            hireling = Hireling.objects.create(warband=warband, name=f"Sword {index}", price=30, race=self.human)
            HirelingItem.objects.create(hireling=hireling, item=self.book_axe, cost=5)
        with self.assertNumQueries(WARBAND_QUERIES):
            response = self.read(row["share_code"])
        self.assertEqual(len(response.data["heroes"]), 5)
        self.assertEqual(len(response.data["henchmen_groups"]), 5)

    def test_an_unknown_deleted_or_campaign_warband_is_not_found(self) -> None:
        self.assertEqual(self.read("ZZZZZZZZ").status_code, 404)
        row = self.make_warband()
        Warband.objects.filter(pk=row["id"]).update(deleted_at=timezone.now())
        self.assertEqual(self.read(row["share_code"]).status_code, 404)
        gone = self.make_warband(name="Retired")
        Campaign.objects.filter(pk=gone["campaign_id"]).update(deleted_at=timezone.now())  # a deleted account's
        self.assertEqual(self.read(gone["share_code"]).status_code, 404)

    def test_a_campaigns_copy_shares_nothing(self) -> None:
        row = self.make_warband()
        body = {"code": row["share_code"]}
        made = self.post_as(self.admin, f"/api/campaigns/{self.campaign.id}/warbands/import/", body)
        self.assertEqual(made.status_code, 201, made.data)
        copy = Warband.objects.get(pk=made.data["warband_id"])
        self.assertIsNone(copy.share_code)
        Warband.objects.filter(pk=row["id"]).update(deleted_at=timezone.now())
        self.assertEqual(self.read(row["share_code"]).status_code, 404)  # its code stops; the copy stays

    def test_a_lists_code_is_no_warbands(self) -> None:
        row = self.make_list()
        self.assertEqual(self.read(row["share_code"]).status_code, 404)


class PublicListTests(WorkshopTestCase):
    def read(self, code: str) -> Any:
        self.client.logout()
        return self.client.get(f"/api/public/lists/{code}/")

    def test_anyone_signed_out_reads_a_shared_list(self) -> None:
        row = self.make_list(copy_of_template_id=self.made.template.id)
        response = self.read(row["share_code"])
        self.assertEqual(response.status_code, 200, response.data)
        body = response.data
        self.assertEqual((body["kind"], body["share_code"], body["name"]), ("list", row["share_code"], "Night Watch"))
        self.assertEqual(len(body["fighters"]), len(self.made.template.fighters.all()))
        self.assertTrue(body["lists"])
        self.assertNotIn("id", body)
        self.assertNotIn("campaign_id", body)
        text = json.dumps(body, default=str)
        self.assertNotIn(self.player.email, text)
        self.assertNotIn(self.player.username, text)

    def test_its_queries_dont_grow_with_its_size(self) -> None:
        row = self.make_list(copy_of_template_id=self.made.template.id)
        with self.assertNumQueries(LIST_QUERIES):
            self.read(row["share_code"])
        template = WarbandTemplate.objects.get(pk=row["id"])
        kit = template.lists.get()
        for index in range(3):
            fighter = TemplateFighter.objects.create(
                template=template, key=f"more-{index}", position=5 + index, kind=HERO, name=f"More {index}", cost=20
            )
            TemplateFighterSpecial.objects.create(fighter=fighter, special=self.large)
            TemplateFighterList.objects.create(fighter=fighter, equipment_list=kit)
            TemplateListItem.objects.create(equipment_list=kit, item=self.book_sword, cost=10 + index)
            TemplateRule.objects.create(template=template, position=5 + index, title=f"Rule {index}")
        with self.assertNumQueries(LIST_QUERIES):
            response = self.read(row["share_code"])
        self.assertEqual(len(response.data["fighters"]), 5)

    def test_an_unknown_archived_book_or_warbands_code_is_not_found(self) -> None:
        self.assertEqual(self.read("ZZZZZZZZ").status_code, 404)
        row = self.make_list()
        WarbandTemplate.objects.filter(pk=row["id"]).update(archived_at=timezone.now())
        self.assertEqual(self.read(row["share_code"]).status_code, 404)
        WarbandTemplate.objects.filter(pk=self.made.template.id).update(share_code="BOOKBOOK")
        self.assertEqual(self.read("BOOKBOOK").status_code, 404)
        warband = self.make_warband()
        self.assertEqual(self.read(warband["share_code"]).status_code, 404)


class PublicThrottleTests(WorkshopTestCase):
    def test_both_reads_count_by_address_in_a_scope_of_their_own(self) -> None:
        for view in (PublicWarbandView, PublicListView):
            self.assertEqual(view.throttle_classes, PUBLIC_SHARE_THROTTLE_CLASSES)
        self.assertEqual([throttle.scope for throttle in PUBLIC_SHARE_THROTTLE_CLASSES], ["public_share_ip"])
        self.assertIn("public_share_ip", settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"])
