"""The campaign map's own rules (William, 3 Dec 2026: "can we add the generic rules as pills above the map"): campaign
rules of kind `map`, copied from the default layout's legend when the map is first switched on and again by a reset,
read with the map, left off the Rules page, written and ordered through the campaign rules' endpoints."""

from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.campaign_presets.models import CampaignPreset
from apps.campaign_presets.services.rules import missing_rules
from apps.campaigns.models import CampaignRule

from .test_campaign_map import MapTestCase

LEGEND = [
    "Campaign rules",
    "Explore the districts",
    "The advantages of districts",
    "Abundance of Wyrdstone",
    "Hard fought district",
    "The Gates of Mordheim",
    "Winning the campaign",
]


class MapRulesTests(MapTestCase):
    def map_rules(self) -> list[str]:
        return [rule["title"] for rule in self.page()["rules"]]

    def test_the_layout_gives_the_maps_rules_in_order(self):
        rules = self.page()["rules"]

        self.assertEqual([rule["title"] for rule in rules], LEGEND)
        self.assertEqual({rule["kind"] for rule in rules}, {"map"})
        self.assertEqual(rules[0]["chart"], None)
        self.assertEqual(rules[0]["umbrella"], "")
        self.assertIn("\n\nSubsequent battles", rules[1]["body"])
        # the districts carry the legend's words too
        gate = self.named(self.page(), "West Gate")["rules"]
        self.assertEqual([rule["title"] for rule in gate], ["The Gates of Mordheim"])
        self.assertIn("Luthor Wollenbaum", gate[0]["text"])

    def test_the_rules_page_leaves_them_out(self):
        CampaignRule.objects.create(campaign=self.campaign, title="Curfew")

        listed = self.get_as(self.player, self.url("campaign-rules/")).json()

        self.assertEqual([rule["title"] for rule in listed], ["Curfew"])

    def test_a_manager_writes_and_orders_them_as_campaign_rules(self):
        rules = self.page()["rules"]
        made = self.post_as(self.owner, self.url("campaign-rules/"), {"kind": "map", "title": "Fog", "body": "Grey."})
        self.assertEqual(made.status_code, 201, made.content)
        self.assertEqual(self.map_rules(), [*LEGEND, "Fog"])
        self.assertEqual(
            self.post_as(self.player, self.url("campaign-rules/"), {"kind": "map", "title": "No"}).status_code, 403
        )

        ids = [made.json()["id"], *[rule["id"] for rule in rules]]
        ordered = self.put_as(self.owner, self.url("campaign-rules/order/"), {"ids": ids, "kind": "map"})

        self.assertEqual(ordered.status_code, 200, ordered.content)
        self.assertEqual(self.map_rules(), ["Fog", *LEGEND])
        # the Rules page's list is ordered without them
        self.assertEqual(self.put_as(self.owner, self.url("campaign-rules/order/"), {"ids": []}).status_code, 200)

    def test_a_map_rule_takes_no_table(self):
        rule = self.page()["rules"][0]
        table = {"dice": "D6", "rows": [{"result": "1", "name": "Rain", "text": "Wet."}]}

        refused = self.patch_as(self.owner, self.url(f"campaign-rules/{rule['id']}/"), {"chart": table})

        self.assertEqual(refused.status_code, 400)
        self.assertEqual(refused.json()["chart"], ["A map rule has no table."])

    def test_reset_replaces_them(self):
        first = self.page()["rules"][0]
        self.patch_as(self.owner, self.url(f"campaign-rules/{first['id']}/"), {"title": "Our rules"})
        self.post_as(self.owner, self.url("campaign-rules/"), {"kind": "map", "title": "Fog"})
        CampaignRule.objects.create(campaign=self.campaign, title="Curfew")

        self.assertEqual(self.post_as(self.owner, self.url("map/reset/")).status_code, 204)

        rules = self.page()["rules"]
        self.assertEqual([rule["title"] for rule in rules], LEGEND)
        self.assertNotEqual(rules[0]["id"], first["id"])
        self.assertTrue(CampaignRule.objects.filter(campaign=self.campaign, title="Curfew").exists())

    def test_a_map_manager_who_may_not_write_rules_resets_the_districts_and_keeps_them(self):
        # The permissions audit (29 Dec 2026): a granted manage_map could delete the map rules through a reset
        # while he could not edit one.
        first = self.page()["rules"][0]
        self.patch_as(self.owner, self.url(f"campaign-rules/{first['id']}/"), {"title": "Our rules"})
        self.grant(self.player, "manage_map")
        self.assertEqual(
            self.patch_as(self.player, self.url(f"campaign-rules/{first['id']}/"), {"title": "No"}).status_code, 403
        )

        self.assertEqual(self.post_as(self.player, self.url("map/reset/")).status_code, 204)

        self.assertEqual(self.map_rules(), ["Our rules", *LEGEND[1:]])
        self.assertEqual(self.page()["rules"][0]["id"], first["id"])

    def test_the_read_does_not_grow_with_rules(self):
        self.client.force_authenticate(user=self.player)
        with CaptureQueriesContext(connection) as few:
            self.client.get(self.url("map/"))
        CampaignRule.objects.bulk_create(
            CampaignRule(campaign=self.campaign, kind="map", title=f"Rule {index}", order=10 + index)
            for index in range(5)
        )

        with self.assertNumQueries(len(few)):
            self.client.get(self.url("map/"))
        self.assertEqual(len(few), 5)

    def test_a_presets_rules_are_not_kept_out_by_a_map_rule_of_their_title(self):
        preset = CampaignPreset.objects.create(slug="test-preset", name="Test preset")
        preset.rules.create(title="Winning the campaign", text="Win.")

        self.assertEqual([rule.title for rule in missing_rules(self.campaign.pk, preset)], ["Winning the campaign"])
