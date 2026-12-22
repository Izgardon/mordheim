"""The warband's health check (William, 2 Dec 2026, feature idea 9): the sheet's `health` gathers every warning the
server gives about a warband and its units, in its own words, each naming what it links to, for whoever may edit the
warband; nobody else gets any. Read from the roster the sheet loads, in a fixed number of queries."""

from typing import Any

from apps.core.testing import count_get_queries
from apps.items.models import Item
from apps.warbands.models import HenchmanItemGap, HenchmenGroupItem, HeroItem

from .roster_support import HENCHMEN, HERO, HIRELING, RosterTestCase, make_unit


class HealthTests(RosterTestCase):
    url: str

    def setUp(self) -> None:
        super().setUp()
        self.url = f"/api/warbands/{self.warband.id}/sheet/"

    def health(self) -> list[dict[str, Any]]:
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        found: list[dict[str, Any]] = response.data["health"]
        return found

    def test_a_sound_warband_has_nothing_to_say(self):
        make_unit(HERO, self.warband, name="Aldric", race=self.race, strength=3)

        self.assertEqual(self.health(), [])

    def test_gathers_the_warbands_and_each_units_warnings_with_where_each_leads(self):
        self.campaign_settings.max_heroes = 1
        self.campaign_settings.save()
        self.warband.max_units = 2
        self.warband.save()
        wizard = make_unit(HERO, self.warband, name="Magnus", caster="Wizard", pending_spells=1, pending_skills=2)
        armour = Item.objects.create(name="Light Armour", type="Armour", subtype="Body Armour")
        HeroItem.objects.create(hero=wizard, item=armour)
        strong = make_unit(HERO, self.warband, name="Bruno", race=self.race, strength=5, initiative=7)
        priest = make_unit(HIRELING, self.warband, name="Brother Karl", caster="Priest", pending_spells=2)
        group = make_unit(HENCHMEN, self.warband, name="Black Knives", max_size=1, members=("Hans", ""))
        row = HenchmenGroupItem.objects.create(henchmen_group=group, item=self.sword)
        hans = group.henchmen.get(name="Hans")
        HenchmanItemGap.objects.create(henchman=hans, group_item=row, reason=HenchmanItemGap.LOST)
        HenchmanItemGap.objects.create(henchman=group.henchmen.get(name=""), group_item=row, left=True)  # left so

        lines = [(line["code"], line["message"], line["target"]) for line in self.health()]

        heroes, units, card = {"section": "heroes"}, {"setting": "max_units"}, lambda kind, unit: f"{kind}-{unit.id}"
        self.assertEqual(
            lines,
            [
                ("hero_cap", "The warband has 2 heroes; the most it may have is 1.", heroes),
                ("warband_over_size", "The warband has 4 models; its warband size is 2.", units),
                (
                    "wizard_in_armour",
                    "Magnus is a wizard: a wizard may cast no spell while he wears armour (Light Armour).",
                    {"unit": card("hero", wizard)},
                ),
                ("picks_to_choose", "Magnus: 2 skills, 1 spell to choose.", {"unit": card("hero", wizard)}),
                (
                    "above_race_max",
                    "Bruno is above his race's maximum: Strength 5 (max 4), Initiative 7 (max 6).",
                    {"unit": card("hero", strong), "edit": True},
                ),
                (
                    "group_over_size",
                    "Black Knives has 2 members; its maximum is 1.",
                    {"unit": card("henchmen_group", group)},
                ),
                ("kit_gap", "Hans of Black Knives has no Sword.", {"unit": card("henchmen_group", group)}),
                (
                    "no_name",
                    "A henchman of Black Knives has no name.",
                    {"unit": card("henchmen_group", group), "edit": True},
                ),
                ("picks_to_choose", "Brother Karl: 2 prayers to choose.", {"unit": card("hireling", priest)}),
            ],
        )

    def test_a_unit_with_no_name_is_named_by_its_kind(self):
        make_unit(HIRELING, self.warband, name=" ")

        self.assertEqual([line["message"] for line in self.health()], ["A hired sword has no name."])

    def test_level_ups_to_roll_and_upkeep_beyond_the_warbands_gold(self):
        # William, 2 Dec 2026: "Add em"
        self.warband.gold = 30
        self.warband.save(update_fields=["gold"])
        aldric = make_unit(HERO, self.warband, name="Aldric", level_up=1)
        group = make_unit(HENCHMEN, self.warband, name="Black Knives", members=("Hans",), level_up=2)
        fee = {"kind": "gold", "gold": 20}
        make_unit(HIRELING, self.warband, name="Ogre", upkeep_fee=fee)
        make_unit(HIRELING, self.warband, name="Elf", upkeep_fee=fee)
        make_unit(HIRELING, self.warband, name="Pacted", upkeep_fee=fee, blood_pacted=True)  # owes none
        make_unit(HIRELING, self.warband, name="Away", upkeep_fee=fee, missing_games=1)  # nor does he

        lines = [(line["code"], line["message"], line["target"]) for line in self.health()]

        # "next": the warning stands right after a battle's upkeep is paid, when it read as still owed
        upkeep = "The hired swords' next upkeep is 40 gc; the warband holds 30 gc."
        self.assertEqual(
            lines,
            [
                ("upkeep_short", upkeep, {"section": "hired_swords"}),
                ("level_up_to_roll", "Aldric: 1 level-up to roll.", {"unit": f"hero-{aldric.id}"}),
                ("level_up_to_roll", "Black Knives: 2 level-ups to roll.", {"unit": f"henchmen_group-{group.id}"}),
            ],
        )
        self.warband.gold = 40
        self.warband.save(update_fields=["gold"])
        self.assertNotIn("upkeep_short", [line["code"] for line in self.health()])

    def test_only_an_editor_reads_it(self):
        make_unit(HERO, self.warband, name="Magnus", pending_skills=1)
        self.client.force_authenticate(user=self.viewer)
        self.assertEqual(self.health(), [])

        self.client.force_authenticate(user=self.manager)
        self.assertEqual(len(self.health()), 1)

    def test_more_warnings_read_no_more_queries(self):
        make_unit(HERO, self.warband, name="Magnus", pending_skills=1, race=self.race, strength=9)
        make_unit(HENCHMEN, self.warband, members=("",), max_size=1)  # each kind's rows read once from the first
        before = count_get_queries(self.client, self.url)
        for number in range(3):
            make_unit(HERO, self.warband, name=f"Hero {number}", pending_skills=1, race=self.race, strength=9)
            make_unit(HENCHMEN, self.warband, members=("", ""), max_size=1)

        self.assertGreater(len(self.health()), 10)
        self.assertEqual(count_get_queries(self.client, self.url), before)


HEALTH_QUERIES = 11  # the warband, the membership, each kind's roster and loadout, resources, mounts: however many
READER_QUERIES = 2  # the warband and the membership: a reader's answer reads no roster


class HealthEndpointTests(RosterTestCase):
    """`health/`: the sheet's lines on their own, which the warband page reads again after every roster write, so
    the card follows a fix without reading the whole sheet (William, 9 Dec 2026: "needs attention banner doesnt
    update live on changes, atleast missing henchmen item changes")."""

    url: str

    def setUp(self) -> None:
        super().setUp()
        self.url = f"/api/warbands/{self.warband.id}/health/"

    def health(self) -> list[dict[str, Any]]:
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, 200)
        found: list[dict[str, Any]] = response.data["health"]
        return found

    def test_a_henchmans_missing_kit_goes_once_the_gap_is_left(self):
        group = make_unit(HENCHMEN, self.warband, name="Black Knives", members=("Hans",))
        row = HenchmenGroupItem.objects.create(henchmen_group=group, item=self.sword)
        gap = HenchmanItemGap.objects.create(henchman=group.henchmen.get(), group_item=row, reason=HenchmanItemGap.LOST)
        self.assertEqual([line["message"] for line in self.health()], ["Hans of Black Knives has no Sword."])

        url = f"/api/warbands/{self.warband.id}/henchmen-groups/{group.id}/gaps/{gap.id}/"
        self.assertEqual(self.client.post(url, {"action": "leave"}, format="json").status_code, 200)

        self.assertEqual(self.health(), [])

    def test_the_lines_are_the_sheets(self):
        make_unit(HERO, self.warband, name="Magnus", pending_skills=1, race=self.race, strength=9)
        make_unit(HENCHMEN, self.warband, members=("",), max_size=1)

        sheet = self.client.get(f"/api/warbands/{self.warband.id}/sheet/").data["health"]

        self.assertEqual(len(sheet), 3)
        self.assertEqual(self.health(), sheet)

    def test_a_member_who_may_not_edit_it_reads_none(self):
        make_unit(HERO, self.warband, name="Magnus", pending_skills=1)
        self.client.force_authenticate(user=self.viewer)

        with self.assertNumQueries(READER_QUERIES):
            self.assertEqual(self.health(), [])

    def test_someone_outside_the_campaign_is_not_found(self):
        self.client.force_authenticate(user=self.outsider)

        self.assertEqual(self.client.get(self.url).status_code, 404)

    def test_a_bigger_roster_reads_no_more_queries(self):
        make_unit(HERO, self.warband, name="Magnus", pending_skills=1, race=self.race, strength=9)
        make_unit(HENCHMEN, self.warband, members=("",), max_size=1)
        make_unit(HIRELING, self.warband, name="Ogre")
        with self.assertNumQueries(HEALTH_QUERIES):
            self.health()
        for number in range(3):
            make_unit(HERO, self.warband, name=f"Hero {number}", pending_skills=1, race=self.race, strength=9)
            make_unit(HENCHMEN, self.warband, members=("", ""), max_size=1)
            make_unit(HIRELING, self.warband, name=f"Hired {number}")

        with self.assertNumQueries(HEALTH_QUERIES):
            self.assertGreater(len(self.health()), 10)
