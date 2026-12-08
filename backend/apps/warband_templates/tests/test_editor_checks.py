"""The editor's warnings, how many warbands use a template, what its types can usually buy, sharing (a campaign's
template is what every warband of its types hires from next, and nothing on a roster changes), and the editor's
query counts (the templates plan, phase 4)."""

from typing import Any

from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.campaigns.models import CampaignSettings
from apps.core.testing import book_warband_type
from apps.items.tests.catalogue_support import ITEMS, SPELLS, make_entry
from apps.skills.models import Skill
from apps.warband_templates.models import TemplateFighter, TemplateFighterList, WarbandTemplate, WarbandTemplateType
from apps.warbands.models import Hero

from .editor_support import EditorTestCase, fighter_body
from .support import PROFILE, make_template


class WarningTests(EditorTestCase):
    def editor(self, template: WarbandTemplate | int | None = None) -> dict[str, Any]:
        response = self.get_as(self.player, f"{self.at('editor/', template=template)}?campaign_id={self.campaign.id}")
        self.assertEqual(response.status_code, 200, response.data)
        body: dict[str, Any] = response.json()
        return body

    def texts(self, body: dict[str, Any]) -> list[tuple[str, str, str]]:
        return [(row["section"], row["key"], row["text"]) for row in body["warnings"]]

    def test_no_leader_no_kit_and_a_list_nobody_buys_from(self) -> None:
        TemplateFighter.objects.filter(pk=self.made.captain.pk).update(max_count=1)
        TemplateFighterList.objects.filter(fighter=self.made.warriors).delete()
        body = self.editor()
        self.assertEqual(
            self.texts(body),
            [
                ("fighters", "", "No fighter is the leader."),
                ("fighters", "warriors", 'No equipment list and no fixed kit: say "None" if they carry nothing.'),
            ],
        )
        TemplateFighter.objects.filter(pk=self.made.captain.pk).update(is_leader=True, fixed_kit="None")
        TemplateFighter.objects.filter(pk=self.made.warriors.pk).update(fixed_kit="None")
        TemplateFighterList.objects.filter(fighter=self.made.captain).delete()
        self.assertEqual(self.texts(self.editor()), [("lists", "kit", "Nobody buys from it.")])

    def test_heroes_over_the_campaigns_hero_cap(self) -> None:
        TemplateFighter.objects.filter(pk=self.made.captain.pk).update(is_leader=True, max_count=1)
        CampaignSettings.objects.filter(campaign=self.campaign).update(max_heroes=2)
        TemplateFighter.objects.create(
            template=self.book, key="champions", kind="hero", name="Champion", max_count=2, **PROFILE
        )
        self.assertIn(("fighters", "", "Up to 3 heroes; the campaign allows 2."), self.texts(self.editor()))
        TemplateFighter.objects.filter(key="champions").update(max_count=None)
        self.assertIn(
            ("fighters", "", "Champion has no most; the campaign allows 2 heroes."), self.texts(self.editor())
        )

    def test_a_type_two_templates_serve_and_one_that_serves_none(self) -> None:
        own = WarbandTemplate.objects.create(name="Night Watch", campaign=self.campaign)
        self.assertEqual(
            self.texts(self.editor(own)), [("basics", "", "It serves no warband type, so no warband uses it.")]
        )
        WarbandTemplateType.objects.create(template=own, campaign=self.campaign, warband_type=self.mercenaries)
        self.assertIn(
            ("basics", "", "Mercenaries: the book's Mercenaries serves it too; this one comes first."),
            self.texts(self.editor(own)),
        )
        self.assertIn(
            (
                "basics",
                "",
                "Mercenaries: Night Watch serves it too and comes first, so this one isn't used for it.",
            ),
            self.texts(self.editor()),
        )


class UsersAndWhoCanTests(EditorTestCase):
    def facts(self, template: WarbandTemplate | int | None = None) -> dict[str, Any]:
        url = f"{self.at('editor/', template=template)}?campaign_id={self.campaign.id}"
        facts: dict[str, Any] = self.get_as(self.player, url).json()["facts"]
        return facts

    def test_a_template_is_used_by_the_warbands_it_comes_first_for(self) -> None:
        self.assertEqual(self.facts()["warbands"], 2)  # Monks and Rats are Mercenaries
        own = WarbandTemplate.objects.create(name="Night Watch", campaign=self.campaign)
        WarbandTemplateType.objects.create(template=own, campaign=self.campaign, warband_type=self.mercenaries)
        self.assertEqual((self.facts()["warbands"], self.facts(own)["warbands"]), (0, 2))

    def template_offers(self, template: WarbandTemplate | None = None) -> dict[int, dict[str, Any]]:
        url = f"{self.at('who-can/', template=template)}?campaign_id={self.campaign.id}"
        return {row["item_id"]: row for row in self.get_as(self.player, url).json()["items"]}

    def test_who_can_says_what_its_types_cant_usually_buy(self) -> None:
        # the Sword's price row names the Mercenaries; the Halberd's names nobody, isn't for everyone and is on no list
        halberd = make_entry(ITEMS, "Halberd", cost=10)
        offers = self.template_offers()
        self.assertTrue(offers[self.book_sword.id]["can_buy"])
        self.assertEqual(
            (offers[halberd.id]["can_buy"], offers[halberd.id]["reason"]), (False, "Not available for Mercenaries.")
        )

    def test_an_item_on_its_own_list_is_usually_available(self) -> None:
        # William, 8 Dec 2026: "yes if on a list then available". The Axe's price row names nobody and isn't for
        # everyone, but the template's Kit list sells it, so no line of the list warns; another list's types still do
        offer = self.template_offers()[self.book_axe.id]
        self.assertEqual((offer["can_buy"], offer["reason"]), (True, ""))
        other = make_template(
            "Night Watch", item=self.book_sword, race=self.human, warband_type=book_warband_type("Night Watch")
        )
        offer = self.template_offers(other.template)[self.book_axe.id]
        self.assertEqual((offer["can_buy"], offer["reason"]), (False, "Not available for Night Watch."))

    def test_who_can_reads_in_the_same_queries_however_long_its_lists(self) -> None:
        url = f"{self.at('who-can/')}?campaign_id={self.campaign.id}"
        self.client.force_authenticate(user=self.player)
        with CaptureQueriesContext(connection) as few:
            self.client.get(url)
        for number in range(3):
            item = make_entry(ITEMS, f"Club {number}", cost=3)
            self.made.kit.lines.create(item=item, cost=3)
        with CaptureQueriesContext(connection) as more:
            self.client.get(url)
        self.assertEqual(len(few), len(more))


class SharingTests(EditorTestCase):
    def test_new_recruits_follow_the_house_version_and_units_on_rosters_stay(self) -> None:
        hero = Hero.objects.create(warband=self.warband, name="Ulrich", fighter_key="captain", price=60)
        self.saved("fighters/captain/", fighter_body(name="Captain", cost=80, lists=["kit"]))
        body = self.get_as(self.player, f"/api/warbands/{self.warband.id}/template/").json()
        captain = next(row for row in body["template"]["fighters"] if row["key"] == "captain")
        self.assertEqual((captain["cost"], captain["have"]["count"]), (80, 1))
        hero.refresh_from_db()
        self.assertEqual(hero.price, 60)


class EditorQueryTests(EditorTestCase):
    def count(self, url: str, method: str = "get", body: dict[str, Any] | None = None) -> int:
        self.client.force_authenticate(user=self.player)
        with CaptureQueriesContext(connection) as captured:
            response = getattr(self.client, method)(url, body, format="json")
        self.assertIn(response.status_code, (200, 201), getattr(response, "data", None))
        return len(captured)

    def grow(self, template: Any = None) -> None:
        for number in range(3):
            fighter = TemplateFighter.objects.create(
                template_id=template or self.book.pk, key=f"extra-{number}", kind="henchman", name="Extra", **PROFILE
            )
            fighter.list_links.create(equipment_list=fighter.template.lists.get())
            fighter.special_links.create(special=self.made.rule)
            fighter.skill_links.create(skill=Skill.objects.get(campaign=None, name="Sprint"))
            fighter.spell_links.create(spell=make_entry(SPELLS, f"Bolt {number}"))

    def test_the_editor_reads_in_the_same_queries_however_much_the_template_holds(self) -> None:
        url = f"{self.at('editor/')}?campaign_id={self.campaign.id}"
        few = self.count(url)
        self.grow()
        self.assertEqual((few, self.count(url)), (15, 15))

    def test_a_section_save_takes_the_same_queries_however_much_the_template_holds(self) -> None:
        version_id = self.saved("fighters/captain/", fighter_body(name="Captain"))["template"]["id"]
        url = self.at("fighters/captain/", template=version_id)
        bolt = make_entry(SPELLS, "Bolt")
        body = {"campaign_id": self.campaign.id, **fighter_body(name="Captain", lists=["kit"], spell_ids=[bolt.id])}
        few = self.count(url, "put", body)
        self.grow(version_id)
        self.assertEqual(few, self.count(url, "put", body))
