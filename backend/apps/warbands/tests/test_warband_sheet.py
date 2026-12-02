"""GET /api/warbands/<id>/sheet/ (PERF-24): the whole sheet in one request, with capability flags."""

from apps.campaigns.models import CampaignMembership, CampaignMembershipPermission, CampaignPermission
from apps.skills.models import Skill
from apps.warbands.models import Henchman, LedgerAction, WarbandResource
from apps.warbands.services import ledger

from .roster_support import HENCHMEN, HERO, HIRELING, RosterTestCase, make_unit

ALL_FLAGS = ("edit", "level_up", "manage_items", "edit_backstory", "delete", "edit_catalogue", "trade", "workshop")


def flags(*granted: str) -> dict[str, bool]:
    return {name: name in granted for name in ALL_FLAGS}


EDITOR = ("edit", "level_up", "manage_items")  # edit_backstory: the warband's owner only (decision 13)


class WarbandSheetTests(RosterTestCase):
    def _url(self, warband_id: int | None = None) -> str:
        return f"/api/warbands/{warband_id or self.warband.id}/sheet/"

    def _populate(self) -> None:
        hero = make_unit(HERO, self.warband, race=self.race, is_leader=True, xp=3, large=True)
        hero.hero_items.create(item=self.sword, cost=10)
        hero.hero_items.create(item=self.axe)
        hero.hero_skills.create(skill=self.skills[0])
        hero.hero_specials.create(special=self.specials[0])
        hero.hero_spells.create(spell=self.spells[0])
        make_unit(HERO, self.warband, name="Fallen hero", dead=True)
        group = make_unit(HENCHMEN, self.warband, race=self.other_race, xp=2, members=("Alpha", "Beta"))
        Henchman.objects.create(group=group, name="Fallen", dead=True)
        group.henchmen_group_items.create(item=self.sword, cost=10)
        group.henchmen_group_skills.create(skill=self.skills[1])
        sword = make_unit(HIRELING, self.warband, rating=12, xp=1)
        sword.hireling_items.create(item=self.axe, cost=5)
        sword.hireling_specials.create(special=self.large)
        WarbandResource.objects.create(warband=self.warband, name="Wyrdstone", amount=2)
        ledger.record(self.warband, LedgerAction.STARTING_GOLD, 500, "Gold")
        ledger.record(self.warband, LedgerAction.BUY, -10, "Sword")

    def test_the_sheet_holds_the_same_bodies_as_the_separate_endpoints(self):
        self._populate()
        base = f"/api/warbands/{self.warband.id}/"

        sheet = self.client.get(self._url()).json()

        self.assertEqual(
            list(sheet),
            [
                "warband",
                "summary",
                "capabilities",
                "rules",
                "plot",  # the plot it follows and its ladder (apps/plots); null here: it follows none
                "item_names",
                "encampments",  # what it holds while the campaign has Encampments on; [] here: they are off
                "workshop",  # a workshop's warband's cost and code (apps/workshop); null here
                "health",  # the health check's lines, for whoever may edit it (services/health.py)
                "heroes",
                "henchmen_groups",
                "hirelings",
            ],
        )
        self.assertEqual(sheet["rules"], self.client.get(f"{base}rules/").json())
        self.assertEqual(sheet["warband"], self.client.get(base).json())
        self.assertEqual(sheet["summary"], self.client.get(f"{base}summary/").json())
        for key, segment in (
            ("heroes", "heroes"),
            ("henchmen_groups", "henchmen-groups"),
            ("hirelings", "hirelings"),
        ):
            with self.subTest(units=key):
                self.assertEqual(sheet[key], self.client.get(f"{base}{segment}/detail/").json())
        self.assertEqual([m["name"] for m in sheet["henchmen_groups"][0]["henchmen"]], ["Alpha", "Beta"])
        self.assertEqual(len(sheet["heroes"]), 1)

    def test_every_units_skills_carry_their_rule_text(self):
        # William, 5 Nov 2026: "on unit profiles, the skills dont show a description"; a skill box opens to the
        # text the payload carries, as a special's and a spell's do
        strike = Skill.objects.create(name="Strike to Injure", description="Add +1 to all injury rolls.")
        hero = make_unit(HERO, self.warband, race=self.race)
        hero.hero_skills.create(skill=strike)
        group = make_unit(HENCHMEN, self.warband, race=self.race, members=("Alpha",))
        group.henchmen_group_skills.create(skill=strike)
        sword = make_unit(HIRELING, self.warband)
        sword.hireling_skills.create(skill=strike)

        sheet = self.client.get(self._url()).json()

        for key in ("heroes", "henchmen_groups", "hirelings"):
            with self.subTest(units=key):
                self.assertEqual(
                    sheet[key][0]["skills"],
                    [{"id": strike.id, "name": "Strike to Injure", "description": "Add +1 to all injury rolls."}],
                )

    def test_an_empty_warband_has_an_empty_roster(self):
        sheet = self.client.get(self._url()).json()
        self.assertEqual((sheet["heroes"], sheet["henchmen_groups"], sheet["hirelings"]), ([], [], []))
        self.assertEqual((sheet["summary"]["rating"], sheet["summary"]["gold"]), (0, 0))

    def test_capabilities_follow_todays_permission_checks(self):
        expected = {
            # owns the warband; no edit_catalogue grant. trade: the owner only (pass 2 decision 10), so campaign
            # owners, admins and managers who may edit the warband still can't trade for it
            "player": flags(*EDITOR, "edit_backstory", "delete", "trade"),
            "campaign_owner": flags(*EDITOR, "edit_catalogue"),
            "admin": flags(*EDITOR, "edit_catalogue"),
            "manager": flags(*EDITOR),  # a player holding manage_warbands
            "viewer": flags(),
        }
        for name, capabilities in expected.items():
            with self.subTest(user=name):
                self.client.force_authenticate(user=getattr(self, name))
                self.assertEqual(self.client.get(self._url()).json()["capabilities"], capabilities)
                # and they agree with the server: a no-op PATCH of the warband is allowed exactly when edit is
                patched = self.client.patch(f"/api/warbands/{self.warband.id}/", {}, format="json")
                self.assertEqual(patched.status_code != 403, capabilities["edit"])

    def test_edit_catalogue_follows_the_grant(self):
        # the flag was add_custom until pass 5 (decision 4): same place, new name
        grant = CampaignPermission.objects.get(code="edit_catalogue")
        membership = CampaignMembership.objects.get(campaign=self.campaign, user=self.viewer)
        CampaignMembershipPermission.objects.create(membership=membership, permission=grant)
        self.client.force_authenticate(user=self.viewer)
        self.assertEqual(self.client.get(self._url()).json()["capabilities"], flags("edit_catalogue"))

    def test_only_campaign_members_can_read_it(self):
        self.client.force_authenticate(user=self.viewer)  # a member who doesn't own the warband
        self.assertEqual(self.client.get(self._url()).status_code, 200)

        self.client.force_authenticate(user=self.outsider)
        response = self.client.get(self._url())
        self.assertEqual((response.status_code, response.json()), (404, {"detail": "Not found"}))

        self.client.force_authenticate(user=self.player)
        response = self.client.get(self._url(999999))
        self.assertEqual((response.status_code, response.json()), (404, {"detail": "Not found"}))

        self.client.force_authenticate(user=None)
        anonymous_detail = self.client.get(f"/api/warbands/{self.warband.id}/")
        response = self.client.get(self._url())
        self.assertEqual(response.status_code, 401)
        self.assertEqual(
            (response.status_code, response.json()), (anonymous_detail.status_code, anonymous_detail.json())
        )
