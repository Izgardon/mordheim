"""One permission pattern for every campaign route (design 0.29 §6): the endpoint x role matrix, capability truth
and the structure that keeps new views on CampaignScopedView.

Actors: `player` ("Pia", only what joining grants), `granted` ("Gil", a player holding every code), `admin`, `owner`,
plus the outsider (a non-member: 404 on every campaign route) and anonymous (401). Each request runs in a savepoint
that is rolled back, so a DELETE or a cancel doesn't change what the next row sees.
"""

import inspect
from typing import Any

from django.db import connection, transaction
from django.test import RequestFactory
from django.test.utils import CaptureQueriesContext
from django.urls import URLPattern, get_resolver
from django.utils import timezone
from rest_framework.request import Request

from apps.battles.models import Battle, BattleParticipant
from apps.campaigns import views as campaign_views
from apps.campaigns.access import CAMPAIGN_RULES, CAPABILITIES, load_campaign_access
from apps.campaigns.constants import PERMISSION_CODES
from apps.campaigns.models import (
    Campaign,
    CampaignEncampment,
    CampaignEncampmentGroup,
    CampaignHouseRule,
    CampaignLocation,
    CampaignLocationGroup,
    CampaignMap,
    CampaignMapConnection,
    CampaignMapDistrict,
    CampaignMessage,
    CampaignRule,
)
from apps.campaigns.views.base import CampaignScopedView
from apps.items.models import Item
from apps.scenarios.models import CampaignScenario, Scenario

from .campaign_support import CampaignTestCase, make_user

MEMBERS = ("player", "granted", "admin", "owner")
OK_ALL = (200, 200, 200, 200)

# method, path under campaigns/<id>/, body, expected status for (player, granted, admin, owner)
MATRIX: list[tuple[str, str, dict[str, Any] | None, tuple[int, int, int, int]]] = [
    ("GET", "", None, OK_ALL),
    ("PATCH", "", {"in_progress": True}, (403, 403, 200, 200)),
    ("PATCH", "", {"max_heroes": 5}, (403, 403, 403, 200)),
    ("PATCH", "", {"name": "Ashes"}, (403, 403, 403, 200)),
    ("DELETE", "", {"name": "Shards"}, (403, 403, 403, 403)),  # archived first (decision 5)
    ("POST", "join-code/", {}, (403, 403, 200, 200)),
    ("GET", "players/", None, OK_ALL),
    ("GET", "battle-history/", None, OK_ALL),
    ("GET", "chronicle/", None, OK_ALL),
    ("GET", "search/?q=ab", None, OK_ALL),
    ("GET", "top-killers/", None, OK_ALL),
    ("GET", "catalogue/archived/", None, OK_ALL),  # Settings → Archived: every member reads it
    ("GET", "active-battles/", None, (403, 200, 200, 200)),
    ("POST", "active-battles/{battle}/cancel/", {}, (403, 200, 200, 200)),
    ("GET", "encampment-groups/", None, OK_ALL),
    ("POST", "encampment-groups/", {"name": "Ward"}, (201, 201, 201, 201)),  # any member adds (William, 1 Jan 2027)
    ("PATCH", "encampment-groups/{camp_group}/", {"name": "Ward 2"}, (403, 200, 200, 200)),
    ("DELETE", "encampment-groups/{camp_group}/", None, (403, 204, 204, 204)),
    ("POST", "encampments/", {"group_id": "{camp_group}", "name": "Camp"}, (201, 201, 201, 201)),
    ("PATCH", "encampments/{camp}/", {"name": "Camp 2"}, (403, 200, 200, 200)),
    ("DELETE", "encampments/{camp}/", None, (403, 204, 204, 204)),
    # anyone takes one for his own warband, whoever holds it; for another's, manage_encampments (William, 24 Nov)
    ("POST", "encampments/{camp}/take/", {"warband_id": "{warband}"}, (200, 200, 200, 200)),
    ("POST", "encampments/{camp}/take/", {"warband_id": "{rival_warband}"}, (403, 200, 200, 200)),
    ("POST", "encampments/{camp}/raze/", {}, (403, 200, 200, 200)),  # the rival's: his player or a manager
    ("POST", "encampments/{camp}/give-up/", {}, (403, 200, 200, 200)),
    ("GET", "map/", None, OK_ALL),
    ("PATCH", "map/", {"background": "plain"}, (403, 200, 200, 200)),
    ("GET", "map/image/", None, (404, 404, 404, 404)),  # none uploaded
    ("DELETE", "map/image/", None, (403, 200, 200, 200)),
    ("POST", "map/reset/", {}, (403, 204, 204, 204)),
    ("POST", "map/districts/", {"name": "Sewers", "x": 5, "y": 5}, (403, 201, 201, 201)),
    ("PATCH", "map/districts/{district}/", {"name": "Ward 2"}, (403, 200, 200, 200)),
    ("DELETE", "map/districts/{district}/", None, (403, 204, 204, 204)),
    ("POST", "map/connections/", {"a": "{district}", "b": "{other_district}"}, (403, 201, 201, 201)),
    ("DELETE", "map/connections/{road}/", None, (403, 204, 204, 204)),
    # a district as an encampment: his own warband takes it; another's, or giving up the rival's, manage_map
    ("POST", "map/districts/{district}/take/", {"warband_id": "{warband}"}, (200, 200, 200, 200)),
    ("POST", "map/districts/{district}/take/", {"warband_id": "{rival_warband}"}, (403, 200, 200, 200)),
    ("POST", "map/districts/{district}/give-up/", {}, (403, 200, 200, 200)),
    ("GET", "scenarios/", None, OK_ALL),
    ("POST", "scenarios/", {"scenario_id": "{scenario}"}, (403, 201, 201, 201)),
    ("PATCH", "scenarios/{scenario_row}/", {"weight": "1.5"}, (403, 200, 200, 200)),
    ("DELETE", "scenarios/{scenario_row}/", None, (403, 204, 204, 204)),
    ("POST", "scenarios/random/", {"players": 2}, OK_ALL),  # drawing is starting a battle's: every member's
    ("GET", "location-groups/", None, OK_ALL),
    ("POST", "location-groups/", {"name": "Docks"}, (403, 201, 201, 201)),
    ("PATCH", "location-groups/{place_group}/", {"name": "Docks 2"}, (403, 200, 200, 200)),
    ("DELETE", "location-groups/{place_group}/", None, (403, 204, 204, 204)),
    ("POST", "locations/", {"group_id": "{place_group}", "name": "Ruin"}, (403, 201, 201, 201)),
    ("PATCH", "locations/{place}/", {"name": "Ruin 2"}, (403, 200, 200, 200)),
    ("DELETE", "locations/{place}/", None, (403, 204, 204, 204)),
    ("GET", "members/", None, (403, 403, 200, 200)),
    ("PUT", "members/{rival}/permissions/", {"permissions": ["edit_catalogue"]}, (403, 403, 200, 200)),
    ("PATCH", "members/{rival}/role/", {"role": "player"}, (403, 403, 403, 200)),
    ("GET", "members/{rival}/removal/", None, (403, 403, 200, 200)),
    ("DELETE", "members/{rival}/", None, (403, 403, 204, 204)),
    ("POST", "ownership/", {"user_id": "{admin}"}, (403, 403, 403, 200)),
    ("POST", "archive/", {}, (403, 403, 403, 200)),
    ("POST", "restore/", {}, (403, 403, 403, 403)),  # not archived: nothing to restore
    ("GET", "leave/", None, (200, 200, 200, 400)),  # the owner hands over first
    ("POST", "leave/", {}, (200, 200, 200, 400)),
    ("GET", "permissions/", None, OK_ALL),
    ("GET", "rules/", None, OK_ALL),
    ("GET", "rules/common/", None, OK_ALL),
    ("POST", "rules/", {"title": "No running"}, (403, 201, 201, 201)),
    ("PATCH", "rules/{rule}/", {"title": "Walk"}, (403, 200, 200, 200)),
    ("DELETE", "rules/{rule}/", None, (403, 204, 204, 204)),
    ("GET", "campaign-rules/", None, OK_ALL),
    ("POST", "campaign-rules/", {"title": "Curfew"}, (403, 403, 201, 201)),  # its owner and admins
    ("PATCH", "campaign-rules/{campaign_rule}/", {"title": "Bell"}, (403, 403, 200, 200)),
    ("PUT", "campaign-rules/order/", {"ids": ["{campaign_rule}"]}, (403, 403, 200, 200)),
    ("DELETE", "campaign-rules/{campaign_rule}/", None, (403, 403, 204, 204)),
    ("GET", "messages/", None, OK_ALL),
    ("POST", "messages/", {"body": "Hi"}, (201, 201, 201, 201)),
    ("DELETE", "messages/{message}/", None, (403, 403, 204, 204)),
    ("POST", "messages/read/", {}, (200, 200, 200, 200)),
]

# capability -> the request it promises will succeed (a path starting with "/" is outside campaigns/<id>/)
REPRESENTATIVE: dict[str, tuple[str, str, dict[str, Any] | None]] = {
    "edit_settings": ("PATCH", "", {"max_heroes": 5}),
    "start": ("PATCH", "", {"in_progress": True}),
    "delete": ("DELETE", "", {"name": "Shards"}),
    "regenerate_join_code": ("POST", "join-code/", {}),
    "view_members": ("GET", "members/", None),
    "grant_permissions": ("PUT", "members/{rival}/permissions/", {"permissions": ["edit_catalogue"]}),
    "change_roles": ("PATCH", "members/{rival}/role/", {"role": "player"}),
    "remove_members": ("DELETE", "members/{rival}/", None),
    "hand_over": ("POST", "ownership/", {"user_id": "{admin}"}),
    "archive": ("POST", "archive/", {}),
    "restore": ("POST", "restore/", {}),
    "leave": ("POST", "leave/", {}),
    "manage_campaign_rules": ("POST", "campaign-rules/", {"title": "Curfew"}),
    "change_results": ("POST", "battles/{ended_battle}/change-result/", {"winners": []}),
    "remove_posts": ("DELETE", "messages/{message}/", None),
    "edit_catalogue": ("POST", "/api/skills/", {"campaign_id": "{campaign}", "name": "Dodge"}),
    "delete_catalogue": ("DELETE", "/api/items/{item}/", None),  # an item nothing holds
    "edit_book_catalogue": ("PATCH", "/api/items/{book_item}/", {"campaign_id": "{campaign}", "name": "Long Rope"}),
    "archived_catalogue": ("GET", "catalogue/archived/", None),
    "manage_rules": ("POST", "rules/", {"title": "No running"}),
    "manage_warbands": ("PATCH", "/api/warbands/{rival_warband}/", {"name": "Rats"}),
    "manage_encampments": ("PATCH", "encampments/{camp}/", {"name": "Camp 2"}),
    "manage_locations": ("POST", "location-groups/", {"name": "Docks"}),
    "manage_map": ("PATCH", "map/districts/{district}/", {"name": "Ward 2"}),
    "manage_scenarios": ("PATCH", "scenarios/{scenario_row}/", {"weight": 2}),
    "manage_battles": ("POST", "active-battles/{battle}/cancel/", {}),
}

NOT_SCOPED = {  # views without a campaign_id, and the players list, whose member check is the list (PERF-41)
    "CampaignListCreateView",
    "JoinCampaignView",
    "CampaignPlayersView",
}


class CampaignAccessFixture(CampaignTestCase):
    """The shared campaign with both pages switched on, one of each record, an inviting battle and `granted`."""

    granted: Any
    refs: dict[str, Any]

    @classmethod
    def setUpTestData(cls) -> None:
        super().setUpTestData()
        campaign = cls.campaign
        cls.granted = make_user("granted@example.com", "Gil")
        client = cls.client_class()
        client.force_authenticate(user=cls.granted)
        assert client.post("/api/campaigns/join/", {"join_code": campaign.join_code}, format="json").status_code == 201
        campaign.settings.enable_encampments = campaign.settings.enable_locations = True
        campaign.settings.enable_map = True
        campaign.settings.save()
        CampaignMap.objects.create(campaign=campaign)
        district = CampaignMapDistrict.objects.create(campaign=campaign, name="Old Ward", holder=cls.rival_warband)
        other_district = CampaignMapDistrict.objects.create(campaign=campaign, name="New Ward")
        third = CampaignMapDistrict.objects.create(campaign=campaign, name="Far Ward")
        battle = Battle.objects.create(
            campaign=campaign, created_by_user=cls.player, scenario="Ford", status=Battle.STATUS_INVITING
        )
        ended = Battle.objects.create(
            campaign=campaign,
            created_by_user=cls.player,
            scenario="Bridge",
            status=Battle.STATUS_ENDED,
            winner_warband_ids_json=[cls.warband.id],
        )
        for user, warband in ((cls.player, cls.warband), (cls.rival, cls.rival_warband)):
            BattleParticipant.objects.create(
                battle=ended, user=user, warband=warband, status=BattleParticipant.STATUS_CONFIRMED_POSTBATTLE
            )
        place_group = CampaignLocationGroup.objects.create(campaign=campaign, name="Old Town")
        camp_group = CampaignEncampmentGroup.objects.create(campaign=campaign, name="The wall")
        scenario = Scenario.objects.create(name="Skirmish")
        other = Scenario.objects.create(name="Occupy")
        cls.refs = {
            "campaign": campaign.id,
            "rival": cls.rival.id,
            "admin": cls.admin.id,
            "rival_warband": cls.rival_warband.id,
            "battle": battle.id,
            "ended_battle": ended.id,
            "message": CampaignMessage.objects.create(campaign=campaign, user=cls.rival, username="Rex", body="Hi").id,
            "warband": cls.warband.id,
            "camp_group": camp_group.id,
            "camp": CampaignEncampment.objects.create(
                campaign=campaign, group=camp_group, name="Old Camp", holder=cls.rival_warband
            ).id,
            "place_group": place_group.id,
            "place": CampaignLocation.objects.create(campaign=campaign, group=place_group, name="Old Ruin").id,
            "rule": CampaignHouseRule.objects.create(campaign=campaign, title="Old rule").id,
            "campaign_rule": CampaignRule.objects.create(campaign=campaign, title="Old ruling").id,
            "item": Item.objects.create(campaign=campaign, name="Lucky Charm", type="Miscellaneous").id,
            "book_item": Item.objects.create(name="Rope", type="Miscellaneous").id,
            "scenario": other.id,
            "district": district.id,
            "other_district": other_district.id,
            "road": CampaignMapConnection.objects.create(campaign=campaign, first=district, second=third).id,
            "scenario_row": CampaignScenario.objects.create(campaign=campaign, scenario=scenario).id,
        }

    def setUp(self) -> None:
        super().setUp()
        self.grant(self.granted, *PERMISSION_CODES)

    def path(self, template: str) -> str:
        filled = template.format(**self.refs)
        return filled if filled.startswith("/") else self.url(filled)

    def filled(self, value: Any) -> Any:
        """A body value with the records' ids put in (inside a list too: a reorder's ids)."""
        if isinstance(value, str):
            return value.format(**self.refs)
        return [self.filled(entry) for entry in value] if isinstance(value, list) else value

    def status_of(self, user: Any, method: str, template: str, body: dict[str, Any] | None = None) -> int:
        """The request's status, with everything it wrote rolled back."""
        self.client.force_authenticate(user=user)  # None: anonymous
        data = {key: self.filled(value) for key, value in (body or {}).items()}
        with transaction.atomic():
            response = getattr(self.client, method.lower())(self.path(template), data, format="json")
            transaction.set_rollback(True)
        return int(response.status_code)


class AccessMatrixTests(CampaignAccessFixture):
    def test_every_campaign_route_answers_each_role_as_before(self):
        for method, template, body, expected in MATRIX:
            for actor, status in zip(MEMBERS, expected, strict=True):
                with self.subTest(route=f"{method} {template}", actor=actor):
                    self.assertEqual(self.status_of(getattr(self, actor), method, template, body), status)

    def test_outsiders_get_404_and_anonymous_401_everywhere(self):
        for method, template, body, _expected in MATRIX:
            with self.subTest(route=f"{method} {template}"):
                self.assertEqual(self.status_of(self.outsider, method, template, body), 404)
                self.assertEqual(self.status_of(None, method, template, body), 401)

    def test_the_list_and_join_need_only_a_login(self):
        self.assertEqual(self.status_of(self.outsider, "GET", "/api/campaigns/"), 200)
        self.assertEqual(self.status_of(None, "GET", "/api/campaigns/"), 401)
        joined = self.status_of(self.outsider, "POST", "/api/campaigns/join/", {"join_code": self.campaign.join_code})
        self.assertEqual(joined, 201)

    def test_switched_off_pages_are_404_for_every_member(self):
        self.enable_features(encampments=False, locations=False)
        self.campaign.settings.__class__.objects.filter(campaign=self.campaign).update(enable_map=False)
        pages = ("encampments/", "encampment-groups/", "locations/", "location-groups/", "map/")
        rows = [row for row in MATRIX if row[1].startswith(pages)]
        for method, template, body, _expected in rows:
            for actor in MEMBERS:
                with self.subTest(route=f"{method} {template}", actor=actor):
                    self.assertEqual(self.status_of(getattr(self, actor), method, template, body), 404)


class CapabilityTruthTests(CampaignAccessFixture):
    """Each capability is true exactly when its representative request succeeds."""

    def test_every_capability_has_a_representative_request(self):
        self.assertEqual(set(REPRESENTATIVE), set(CAPABILITIES))

    def test_capabilities_match_what_the_server_allows(self):
        for actor in MEMBERS:
            capabilities = self.get_as(getattr(self, actor), self.url()).json()["capabilities"]
            # and start_battle, which reads his battles (battles/tests/test_battle_one_battle.py)
            self.assertEqual(list(capabilities), [*CAPABILITIES, "start_battle"])
            for name, (method, template, body) in REPRESENTATIVE.items():
                with self.subTest(actor=actor, capability=name):
                    allowed = 200 <= self.status_of(getattr(self, actor), method, template, body) < 300
                    self.assertEqual(capabilities[name], allowed)

    def test_capabilities_match_what_an_archived_campaign_allows(self):
        # decision 5: every write, in the campaign's warbands and catalogue too, answers 403 campaign_archived but
        # restore and delete (the owner's)
        Campaign.objects.filter(id=self.campaign.id).update(archived_at=timezone.now())
        for actor in MEMBERS:
            capabilities = self.get_as(getattr(self, actor), self.url()).json()["capabilities"]
            for name, (method, template, body) in REPRESENTATIVE.items():
                with self.subTest(actor=actor, capability=name):
                    allowed = 200 <= self.status_of(getattr(self, actor), method, template, body) < 300
                    self.assertEqual(capabilities[name], allowed)

    def test_a_switched_off_page_is_no_capability(self):
        self.enable_features(encampments=False, locations=False)
        capabilities = self.get_as(self.owner, self.url()).json()["capabilities"]
        self.assertEqual((capabilities["manage_encampments"], capabilities["manage_locations"]), (False, False))

    def test_the_detail_costs_three_queries_for_every_role(self):
        for actor in MEMBERS:
            self.client.force_authenticate(user=getattr(self, actor))
            with self.subTest(actor=actor), CaptureQueriesContext(connection) as captured:
                self.assertEqual(self.client.get(self.url()).status_code, 200)
            self.assertLessEqual(len(captured), 3)


class AccessLoadTests(CampaignAccessFixture):
    def request_by(self, user: Any) -> Request:
        request = Request(RequestFactory().get("/"))
        request.user = user
        return request

    def test_one_query_reads_membership_role_settings_and_codes_once_per_request(self):
        request = self.request_by(self.granted)

        with self.assertNumQueries(1):
            access = load_campaign_access(request, self.campaign.id)
            self.assertIs(load_campaign_access(request, self.campaign.id), access)
            assert access is not None
            self.assertEqual(access.codes, sorted(PERMISSION_CODES))
            self.assertTrue(access.feature("enable_encampments"))
        self.assertEqual(access.campaign.settings.max_players, 8)

    def test_a_non_member_has_no_access(self):
        self.assertIsNone(load_campaign_access(self.request_by(self.outsider), self.campaign.id))


class StructureTests(CampaignTestCase):
    """New campaign views can't skip the check: each derives from CampaignScopedView (or is listed here), and each
    method it handles names a rule that exists."""

    def test_every_campaign_view_is_scoped_or_listed(self):
        classes = {name: cls for name, cls in inspect.getmembers(campaign_views, inspect.isclass)}
        scoped = {name for name, cls in classes.items() if issubclass(cls, CampaignScopedView)}
        self.assertEqual(set(classes) - scoped - {"CampaignScopedView"}, NOT_SCOPED)

    def test_every_handled_method_names_a_known_rule(self):
        for name, cls in inspect.getmembers(campaign_views, inspect.isclass):
            if not issubclass(cls, CampaignScopedView) or cls is CampaignScopedView:
                continue
            for method in ("get", "post", "put", "patch", "delete"):
                if hasattr(cls, method):
                    with self.subTest(view=name, method=method):
                        self.assertIn(cls.rules.get(method.upper()), CAMPAIGN_RULES)

    def test_every_campaign_url_routes_to_a_campaign_view(self):
        patterns = [
            entry for entry in get_resolver("apps.campaigns.urls").url_patterns if isinstance(entry, URLPattern)
        ]
        exported = set(campaign_views.__all__)
        for pattern in patterns:
            with self.subTest(route=str(pattern.pattern)):
                self.assertIn(pattern.callback.view_class.__name__, exported)  # type: ignore[attr-defined]
        self.assertEqual(len(patterns), len(exported))
