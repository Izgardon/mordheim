"""The campaign map (William, 30 Nov 2026): switched on, a campaign gets the default layout of Mordheim's districts and
roads, which `manage_map` holders then edit (move, add, remove, join and part districts, and its picture); any warband
takes a district whoever holds it (warned), its holder's player or a manager gives it up, each change logged."""

from typing import Any
from unittest import mock

from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.campaigns.models import (
    CampaignMap,
    CampaignMapConnection,
    CampaignMapDistrict,
    CampaignMapImage,
    CampaignSettings,
)
from apps.campaigns.services.map_layout import read_layout
from apps.warbands.models import WarbandLog

from .campaign_support import CampaignTestCase

VIEWS = "apps.campaigns.views.maps"
WEBP = b"RIFF\x24\x00\x00\x00WEBPVP8 " + b"\x00" * 24


class MapTestCase(CampaignTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.switch(True)
        self.events = self.patched("send_map_changed")
        self.warband_events = self.patched("send_warband_changed")
        self.bridge = CampaignMapDistrict.objects.get(campaign=self.campaign, name="Middle Bridge")

    def patched(self, name: str) -> mock.MagicMock:
        patcher = mock.patch(f"{VIEWS}.{name}")
        self.addCleanup(patcher.stop)
        return patcher.start()

    def switch(self, on: bool) -> Any:
        response = self.patch_as(self.owner, self.url(), {"enable_map": on})
        assert response.status_code == 200, response.content
        return response

    def page(self, user: Any = None) -> dict[str, Any]:
        response = self.get_as(user or self.player, self.url("map/"))
        self.assertEqual(response.status_code, 200, response.content)
        data: dict[str, Any] = response.json()
        return data

    def named(self, page: dict[str, Any], name: str) -> dict[str, Any]:
        return next(district for district in page["districts"] if district["name"] == name)

    def neighbours(self, page: dict[str, Any], name: str) -> list[str]:
        ids = {district["id"]: district["name"] for district in page["districts"]}
        me = self.named(page, name)["id"]
        roads = [road for road in page["connections"] if me in (road["a"], road["b"])]
        return sorted(ids[road["b"] if road["a"] == me else road["a"]] for road in roads)

    def district_url(self, district: Any, action: str = "") -> str:
        return self.url(f"map/districts/{district.id}/{action}")

    def logs(self, warband: Any) -> list[tuple[str, str]]:
        rows = WarbandLog.objects.filter(warband=warband, feature="map").order_by("id")
        return [(row.entry_type, row.payload["message"]) for row in rows]


class MapLayoutTests(MapTestCase):
    def test_switching_it_on_copies_the_default_layout_once(self):
        page = self.page()

        self.assertEqual(page["map"], {"background": "mordheim", "image": None})
        self.assertEqual(len(page["districts"]), 34)
        self.assertEqual(len(page["connections"]), 65)
        self.assertEqual(
            self.neighbours(page, "Middle Bridge"),
            [
                "Amphitheatre",
                "Count Steinhardt's Palace",
                "Executioner's Square",
                "Merchants' Quarter",
                "Rich Quarter",
                "Statue of Count Gotthard",
                "The Rock",
            ],
        )
        bridge = self.named(page, "Middle Bridge")
        self.assertEqual(
            [rule["title"] for rule in bridge["rules"]], ["Advantage", "Abundance of Wyrdstone", "Hard fought"]
        )
        self.assertEqual(self.named(page, "Sigmar Haven")["rules"], [])
        # off and on again: the campaign's own map stays as it was edited
        self.patch_as(self.owner, self.district_url(self.bridge), {"name": "Old Bridge"})
        self.switch(False)
        self.assertEqual(self.get_as(self.player, self.url("map/")).status_code, 404)
        self.switch(True)
        self.assertEqual(self.named(self.page(), "Old Bridge")["id"], self.bridge.id)
        self.assertEqual(CampaignMap.objects.filter(campaign=self.campaign).count(), 1)

    def test_a_campaign_created_with_it_on_has_the_layout(self):
        made = self.post_as(self.owner, "/api/campaigns/", {"name": "Mapped", "enable_map": True}).json()
        self.assertTrue(made["enable_map"])
        self.assertEqual(CampaignMapDistrict.objects.filter(campaign_id=made["id"]).count(), 34)
        plain = self.post_as(self.owner, "/api/campaigns/", {"name": "Unmapped"}).json()
        self.assertFalse(CampaignMap.objects.filter(campaign_id=plain["id"]).exists())

    def test_the_layout_file_is_whole(self):
        layout = read_layout()
        names = {district["name"] for district in layout["districts"]}
        self.assertIn("Dwarven District", names)
        self.assertIn("Cutthroat's Den", names)
        self.assertIn("Black Pit Settlement", names)
        self.assertTrue(all(set(road) <= names for road in layout["connections"]))

    def test_the_capability_follows_the_switch(self):
        detail = self.get_as(self.owner, self.url()).json()
        self.assertTrue(detail["capabilities"]["manage_map"])
        self.assertFalse(self.get_as(self.player, self.url()).json()["capabilities"]["manage_map"])
        self.switch(False)
        self.assertFalse(self.get_as(self.owner, self.url()).json()["capabilities"]["manage_map"])

    def test_reset_takes_every_district_off_and_copies_the_layout_again(self):
        self.post_as(self.player, self.district_url(self.bridge, "take/"), {"warband_id": self.warband.id})
        self.delete_as(self.owner, self.district_url(self.bridge))
        self.assertEqual(self.post_as(self.player, self.url("map/reset/")).status_code, 403)

        self.assertEqual(self.post_as(self.owner, self.url("map/reset/")).status_code, 204)

        page = self.page()
        self.assertEqual(len(page["districts"]), 34)
        self.assertEqual(self.named(page, "Middle Bridge")["holder"], None)
        self.assertNotEqual(self.named(page, "Middle Bridge")["id"], self.bridge.id)


class MapReadTests(MapTestCase):
    def test_the_read_does_not_grow_with_rows(self):
        self.client.force_authenticate(user=self.player)
        with CaptureQueriesContext(connection) as few:
            self.client.get(self.url("map/"))
        for district in CampaignMapDistrict.objects.filter(campaign=self.campaign)[:6]:
            district.holder = self.rival_warband
            district.save()
        made = [CampaignMapDistrict.objects.create(campaign=self.campaign, name=f"Ward {i}") for i in range(4)]
        CampaignMapConnection.objects.create(campaign=self.campaign, first=made[0], second=made[1])

        with self.assertNumQueries(len(few)):
            self.client.get(self.url("map/"))

    def test_the_read_takes_five_queries(self):
        self.client.force_authenticate(user=self.player)
        # his access, the map with its own rules, the warbands he takes for, the districts with their holders, the roads
        with self.assertNumQueries(5):
            self.client.get(self.url("map/"))

    def test_strangers_and_a_switched_off_map_are_not_found(self):
        self.assertEqual(self.get_as(self.outsider, self.url("map/")).status_code, 404)
        self.assertEqual(self.get_as(self.outsider, self.url("map/", self.elsewhere)).status_code, 404)


class MapWriteTests(MapTestCase):
    def test_a_manager_adds_moves_edits_and_removes_districts(self):
        body = {"name": "Sewers", "x": 10, "y": 90, "rules": [{"title": "Advantage", "text": "Dark."}]}
        made = self.post_as(self.owner, self.url("map/districts/"), body)
        self.assertEqual(made.status_code, 201, made.content)
        self.assertEqual((made.json()["holder"], made.json()["rules"]), (None, body["rules"]))
        sewers = CampaignMapDistrict.objects.get(id=made.json()["id"])

        moved = self.patch_as(self.owner, self.district_url(sewers), {"x": 12.5, "y": 88, "colour": "#aa3322"})
        self.assertEqual((moved.json()["x"], moved.json()["y"], moved.json()["colour"]), (12.5, 88, "#aa3322"))
        self.assertTrue(self.events.called)

        self.assertEqual(self.delete_as(self.owner, self.district_url(self.bridge)).status_code, 204)
        page = self.page()
        self.assertNotIn("Middle Bridge", [district["name"] for district in page["districts"]])
        self.assertFalse([road for road in page["connections"] if self.bridge.id in (road["a"], road["b"])])
        self.bridge.refresh_from_db()
        self.assertIsNotNone(self.bridge.removed_at)

    def test_bad_writes_are_refused(self):
        for body in (
            {"name": "Off", "x": 101, "y": 5},
            {"name": "", "x": 5, "y": 5},
            {"name": "Blank rule", "x": 5, "y": 5, "rules": [{"title": "", "text": ""}]},
            {"name": "Colour", "x": 5, "y": 5, "colour": "red"},
        ):
            with self.subTest(body):
                self.assertEqual(self.post_as(self.owner, self.url("map/districts/"), body).status_code, 400)

    def test_a_patch_never_writes_who_holds_it(self):
        self.patch_as(self.owner, self.district_url(self.bridge), {"holder": self.warband.id})
        self.bridge.refresh_from_db()
        self.assertIsNone(self.bridge.holder_id)

    def test_roads_are_made_once_and_taken_off(self):
        sewers = CampaignMapDistrict.objects.create(campaign=self.campaign, name="Sewers")
        url = self.url("map/connections/")

        made = self.post_as(self.owner, url, {"a": sewers.id, "b": self.bridge.id})
        again = self.post_as(self.owner, url, {"a": self.bridge.id, "b": sewers.id})

        self.assertEqual((made.status_code, again.status_code), (201, 200))
        self.assertEqual(made.json(), again.json())
        self.assertEqual(made.json()["a"], min(sewers.id, self.bridge.id))
        same = self.post_as(self.owner, url, {"a": sewers.id, "b": sewers.id})
        self.assertEqual((same.status_code, same.json()["code"]), (400, "map_same_district"))
        foreign = self.post_as(self.owner, url, {"a": sewers.id, "b": 999999})
        self.assertEqual((foreign.status_code, foreign.json()["code"]), (400, "map_district_unknown"))
        self.assertEqual(self.delete_as(self.owner, self.url(f"map/connections/{made.json()['id']}/")).status_code, 204)
        self.assertEqual(self.delete_as(self.owner, self.url(f"map/connections/{made.json()['id']}/")).status_code, 404)

    def test_writes_need_manage_map(self):
        body = {"name": "Mine", "x": 5, "y": 5}
        self.assertEqual(self.post_as(self.player, self.url("map/districts/"), body).status_code, 403)
        self.assertEqual(self.patch_as(self.player, self.url("map/"), {"background": "plain"}).status_code, 403)
        self.grant(self.player, "manage_map")
        self.assertEqual(self.post_as(self.player, self.url("map/districts/"), body).status_code, 201)
        self.assertEqual(
            self.patch_as(self.player, self.url("map/"), {"background": "plain"}).json()["background"], "plain"
        )

    def test_an_archived_campaign_is_read_only(self):
        self.assertEqual(self.post_as(self.owner, self.url("archive/")).status_code, 200)
        moved = self.patch_as(self.owner, self.district_url(self.bridge), {"x": 1})
        self.assertEqual((moved.status_code, moved.json()["code"]), (403, "campaign_archived"))
        self.assertEqual(
            self.named(self.page(self.owner), "Middle Bridge")["capabilities"], {"take": False, "give_up": False}
        )


class MapImageTests(MapTestCase):
    def upload(self, data: bytes = WEBP, kind: str = "image/webp", width: int = 1600, height: int = 900) -> Any:
        self.client.force_authenticate(user=self.owner)
        url = self.url(f"map/image/?width={width}&height={height}")
        return self.client.put(url, data=data, content_type=kind)

    def test_an_uploaded_image_is_the_picture_and_is_served_by_its_hash(self):
        response = self.upload()
        self.assertEqual(response.status_code, 200, response.content)
        image = response.json()["image"]
        self.assertEqual((response.json()["background"], image["width"], image["height"]), ("image", 1600, 900))
        self.assertEqual(self.page()["map"]["image"]["hash"], image["hash"])

        self.client.force_authenticate(user=self.player)
        served = self.client.get(self.url("map/image/"))
        self.assertEqual((served.status_code, served["Content-Type"], served.content), (200, "image/webp", WEBP))
        self.assertEqual(served["ETag"], f'"{image["hash"]}"')
        cached = self.client.get(self.url("map/image/"), HTTP_IF_NONE_MATCH=f'"{image["hash"]}"')
        self.assertEqual((cached.status_code, cached.content), (304, b""))

    def test_the_read_never_loads_the_bytes(self):
        self.upload()
        self.client.force_authenticate(user=self.player)
        with CaptureQueriesContext(connection) as read:
            self.client.get(self.url("map/"))
        self.assertFalse([query for query in read.captured_queries if "campaign_map_image" in query["sql"]])

    def test_removing_it_brings_the_art_back(self):
        self.upload()
        self.client.force_authenticate(user=self.owner)
        removed = self.client.delete(self.url("map/image/"))
        self.assertEqual(removed.json(), {"background": "mordheim", "image": None})
        self.assertFalse(CampaignMapImage.objects.exists())
        self.assertEqual(self.get_as(self.player, self.url("map/image/")).status_code, 404)
        refused = self.patch_as(self.owner, self.url("map/"), {"background": "image"})
        self.assertEqual((refused.status_code, refused.json()["code"]), (400, "map_no_image"))

    def test_what_is_not_an_image_of_its_type_or_size_is_refused(self):
        cases = (
            (b"not an image", "image/webp", 10, 10, "map_image_type"),
            (WEBP, "image/png", 10, 10, "map_image_type"),
            (WEBP, "image/webp", 0, 10, "map_image_size"),
            (WEBP + b"\x00" * (2 * 1024 * 1024), "image/webp", 10, 10, "map_image_too_big"),
        )
        for data, kind, width, height, code in cases:
            with self.subTest(code):
                response = self.upload(data, kind, width, height)
                self.assertEqual((response.status_code, response.json()["code"]), (400, code))

    def test_only_a_manager_uploads(self):
        self.client.force_authenticate(user=self.player)
        response = self.client.put(self.url("map/image/?width=5&height=5"), data=WEBP, content_type="image/webp")
        self.assertEqual(response.status_code, 403)


class MapHoldingTests(MapTestCase):
    def take(self, user: Any, warband: Any) -> Any:
        return self.post_as(user, self.district_url(self.bridge, "take/"), {"warband_id": warband.id})

    def test_taking_one_logs_it_and_shows_the_holder_and_his_colour(self):
        response = self.take(self.player, self.warband)

        self.assertEqual(response.status_code, 200, response.content)
        holder = response.json()["district"]["holder"]
        self.assertEqual((holder["id"], holder["name"], holder["player"]), (self.warband.id, "Monks", "Pia"))
        self.assertEqual(holder["colour"], self.warband.dice_color)
        self.assertEqual(self.logs(self.warband), [("taken", "Took Middle Bridge.")])
        self.warband_events.assert_called_once_with(self.campaign.id, self.warband.id, None)

    def test_taking_one_another_holds_warns_and_changes_hands(self):
        self.take(self.rival, self.rival_warband)

        response = self.take(self.player, self.warband)

        self.assertEqual(
            response.json()["warnings"], [{"code": "district_taken_from", "message": "Rats held Middle Bridge."}]
        )
        self.assertEqual(self.logs(self.warband), [("taken", "Took Middle Bridge from Rats.")])
        self.assertEqual(self.logs(self.rival_warband)[-1], ("lost", "Lost Middle Bridge to Monks."))
        self.assertEqual(
            self.named(self.page(self.rival), "Middle Bridge")["capabilities"], {"take": True, "give_up": False}
        )
        again = self.take(self.player, self.warband)
        self.assertEqual([warning["code"] for warning in again.json()["warnings"]], ["district_held_already"])

    def test_only_his_own_warband_unless_he_manages(self):
        self.assertEqual(self.take(self.player, self.rival_warband).status_code, 403)
        self.grant(self.player, "manage_map")
        self.assertEqual(self.take(self.player, self.rival_warband).status_code, 200)

    def test_a_warband_manager_takes_and_gives_up_for_any_warband(self):
        # William, 1 Jan 2027: manage_warbands takes an encampment or a district for any warband
        self.grant(self.player, "manage_warbands")
        self.assertEqual(self.take(self.player, self.rival_warband).status_code, 200)
        self.assertEqual(self.post_as(self.player, self.district_url(self.bridge, "give-up/")).status_code, 200)

    def test_giving_it_up_frees_it_and_logs_it(self):
        self.take(self.player, self.warband)
        self.assertEqual(self.post_as(self.rival, self.district_url(self.bridge, "give-up/")).status_code, 403)

        response = self.post_as(self.player, self.district_url(self.bridge, "give-up/"))

        self.assertEqual(response.json()["district"]["holder"], None)
        self.assertEqual(self.logs(self.warband)[-1], ("given_up", "Gave up Middle Bridge."))
        twice = self.post_as(self.owner, self.district_url(self.bridge, "give-up/"))
        self.assertEqual([warning["code"] for warning in twice.json()["warnings"]], ["district_not_held"])

    def test_a_deleted_warband_leaves_it_held_by_nobody(self):
        self.take(self.player, self.warband)
        self.warband.delete()
        self.bridge.refresh_from_db()
        self.assertIsNone(self.bridge.holder_id)

    def test_a_preset_may_switch_it_on(self):
        from apps.campaign_presets.models import DICTATED_BY_FIELD

        self.assertEqual(DICTATED_BY_FIELD["enable_map"].label, "Campaign map")
        CampaignSettings.objects.filter(campaign=self.campaign).update(enable_map=False)
        self.assertEqual(self.take(self.player, self.warband).status_code, 404)
