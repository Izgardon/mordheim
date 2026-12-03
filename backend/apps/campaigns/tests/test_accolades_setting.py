"""Accolades as a campaign setting (William, 3 Dec 2026): on at first, switched off by whoever edits the settings,
and a preset may dictate it, as it dictates blood pacts; a new campaign awards from its own start."""

from typing import Any

from apps.campaign_presets.models import CampaignPreset
from apps.campaigns.models import Campaign, CampaignSettings

from .campaign_support import CampaignTestCase


class AccoladesSettingTests(CampaignTestCase):
    def switch(self, on: bool, user: Any = None) -> Any:
        return self.patch_as(user or self.owner, self.url(), {"accolades": on})

    def row(self, campaign_id: int | None = None) -> CampaignSettings:
        return CampaignSettings.objects.get(campaign_id=campaign_id or self.campaign.id)

    def test_it_is_on_at_first(self):
        self.assertTrue(self.get_as(self.player, self.url()).json()["accolades"])
        self.assertTrue(self.row().accolades)

    def test_only_those_who_edit_the_settings_switch_it(self):
        self.assertEqual([self.switch(False, user).status_code for user in (self.player, self.admin)], [403, 403])
        self.assertTrue(self.row().accolades)

    def test_the_owner_switches_it_off_and_on_again(self):
        off = self.switch(False)
        self.assertEqual((off.status_code, off.json()["accolades"]), (200, False))
        self.assertFalse(self.row().accolades)
        self.assertTrue(self.switch(True).json()["accolades"])

    def test_a_preset_dictates_it_and_says_so(self):
        preset = CampaignPreset.objects.create(slug="grim", name="Grim", accolades=False)
        quiet = CampaignPreset.objects.create(slug="quiet", name="Quiet")
        created = self.post_as(
            self.owner, "/api/campaigns/", {"name": "Ashes", "max_players": 4, "preset_id": preset.pk}
        )
        self.assertEqual(created.status_code, 201, created.data)
        campaign_id = created.data["id"]

        self.assertFalse(self.row(campaign_id).accolades)
        sets = self.get_as(self.owner, f"/api/campaigns/{campaign_id}/preset/").json()["sets"]
        self.assertIn(("accolades", "Accolades", "off"), [(s["field"], s["label"], s["text"]) for s in sets])  # fmt: skip

        # a preset that says nothing about it leaves the campaign's own value alone
        self.assertEqual(self.patch_as(self.owner, f"/api/campaigns/{campaign_id}/", {"preset_id": quiet.pk}).status_code, 200)  # fmt: skip
        self.assertFalse(self.row(campaign_id).accolades)

    def test_a_new_campaign_awards_from_its_own_start(self):
        created = self.post_as(self.owner, "/api/campaigns/", {"name": "Ashes", "max_players": 4})
        campaign = Campaign.objects.get(id=created.data["id"])
        self.assertLessEqual(abs((campaign.accolades_from - campaign.created_at).total_seconds()), 5)
