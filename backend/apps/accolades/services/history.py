"""What the campaign accolades are counted from: some warbands' units and what they have lived through, read in a fixed
number of queries however long the campaign.

Only battles played in the app count (William, 3 Dec 2026: "it shouldnt ever use pure recorded battles for any
increment"), and only those that ended once the campaign had accolades (`Campaign.accolades_from`, "just new"): normal
battles, ended, with the warband on their record. A unit is any of the warbands' heroes, hired swords (dramatis
personae too) and henchmen not dismissed, dead ones included (a kill rolled Dead after he fell still counts for him).
"""

from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

from django.contrib.postgres.expressions import ArraySubquery
from django.db.models import Count, F, IntegerField, OuterRef, Q, QuerySet, Subquery
from django.db.models.functions import Coalesce, JSONObject

from apps.battles.models import Battle, BattleKill
from apps.bounties.models import Bounty
from apps.campaigns.chronicle import injured_results
from apps.campaigns.models import Campaign
from apps.items.models import ItemAvailability
from apps.warbands.models import Henchman, HenchmanItemGap, HenchmenGroupItem, Hero, HeroItem, Hireling, HirelingItem
from apps.warbands.services.battle_record import on_record

from ..models import HENCHMAN, HERO, HIRELING

INJURY = "injury"  # a special's category (apps/special/categories.py)
KILL_FIELDS = (
    "battle_id",
    "created_at",
    "killed",
    "killer_warband_id",
    "killer_kind",
    "killer_hero_id",
    "killer_henchman_id",
    "killer_hireling_id",
    "killer_key",
    "victim_kind",
    "victim_warband_id",
    "victim_hero_id",
    "victim_henchman_id",
    "victim_hireling_id",
    "victim_key",
)


@dataclass
class Holder:
    """A unit who may hold accolades: his key ("hero:12"), his warband, his name and row keys, and what the
    campaign accolades read off him now."""

    key: str
    warband_id: int
    name: str
    columns: dict[str, Any]
    alive: bool
    injuries: int = 0
    kit_worth: int = 0  # what he carries at the items' usual prices (`usual_price`), one copy each
    bounties: list["Standing"] = field(default_factory=list)  # every bounty ever put on his head (a hero's)


@dataclass(frozen=True)
class Standing:
    """A bounty on his head: from when, and until when (None while it stands)."""

    id: int
    created_at: datetime
    closed_at: datetime | None


@dataclass(frozen=True)
class Fought:
    """A battle he fought in: whether he ended it out of action, and whether its post battle rolled him a serious
    injury he lived through."""

    battle_id: int
    ended_at: datetime
    out: bool
    survived_roll: bool


def usual_price() -> Subquery:
    """One column: the outer row's item (`item_id`) at its usual store price (William, 3 Dec 2026: "gilded should just
    be the items price not paid for price"): its common row's cost, the item's own before another book's, a dice part
    left out; an item with no common row at its least rare priced row's; 0 for an item with no price at all."""
    rows = ItemAvailability.objects.filter(item_id=OuterRef("item_id"), cost__isnull=False).order_by(
        F("rarity").asc(nulls_first=True), F("campaign_type_id").asc(nulls_first=True), "id"
    )
    return Subquery(rows.values("cost")[:1], output_field=IntegerField())


def _kit(link: Any, parent: str) -> ArraySubquery:
    """His items' usual prices, a copy each."""
    rows = link.objects.filter(**{parent: OuterRef("pk")}).order_by("id")
    return ArraySubquery(rows.annotate(usual=Coalesce(usual_price(), 0)).values("usual"))


def _bounties(campaign_id: int) -> ArraySubquery:
    rows = Bounty.objects.filter(campaign_id=campaign_id, target_hero_id=OuterRef("pk")).order_by("id")
    return ArraySubquery(rows.values(json=JSONObject(id="id", created_at="created_at", closed_at="closed_at")))


def _standing(entry: dict[str, Any]) -> Standing:
    closed = entry.get("closed_at")
    return Standing(
        int(entry["id"]),
        datetime.fromisoformat(entry["created_at"]),
        datetime.fromisoformat(closed) if closed else None,
    )


def _injuries(relation: str) -> Count:
    return Count(relation, filter=Q(**{f"{relation}__special__category": INJURY}), distinct=True)


def _unit_holders(campaign_id: int, warband_ids: list[int]) -> list[Holder]:
    holders = []
    for model, kind, links, specials in (
        (Hero, HERO, HeroItem, "hero_specials"),
        (Hireling, HIRELING, HirelingItem, "hireling_specials"),
    ):
        units: QuerySet[Any] = model.objects.filter(warband_id__in=warband_ids, dismissed_at__isnull=True)
        units = units.only("id", "name", "dead", "warband_id")
        rows = units.annotate(injury_count=_injuries(specials), kit_prices=_kit(links, kind))
        if kind == HERO:
            rows = rows.annotate(bounty_rows=_bounties(campaign_id))
        for unit in rows.order_by("id"):
            holders.append(
                Holder(
                    f"{kind}:{unit.id}",
                    unit.warband_id,
                    unit.name,
                    {"unit_kind": kind, f"{kind}_id": unit.id},
                    not unit.dead,
                    unit.injury_count,
                    sum(unit.kit_prices or []),
                    [_standing(entry) for entry in getattr(unit, "bounty_rows", None) or []],
                )
            )
    return holders


def _member_holders(warband_ids: list[int]) -> list[Holder]:
    """Each henchman as himself (William, 3 Dec 2026), carrying one copy of each of his group's loadout rows but the
    ones he has a gap on (henchmen loadouts)."""
    rows = HenchmenGroupItem.objects.filter(henchmen_group_id=OuterRef("group_id")).order_by("id")
    gaps = HenchmanItemGap.objects.filter(henchman_id=OuterRef("pk")).order_by("id").values("group_item_id")
    members = (
        Henchman.objects.filter(group__warband_id__in=warband_ids, dismissed_at__isnull=True)
        .filter(group__dismissed_at__isnull=True)
        .select_related("group")
        .only("id", "name", "dead", "group__id", "group__warband_id", "group__dead")
        .annotate(kit_rows=ArraySubquery(rows.values(json=JSONObject(id="id", usual=Coalesce(usual_price(), 0)))))
        .annotate(gap_rows=ArraySubquery(gaps))
        .order_by("id")
    )
    holders = []
    for member in members:
        lacking = set(member.gap_rows or [])
        worth = sum(int(row["usual"]) for row in member.kit_rows or [] if row["id"] not in lacking)
        columns = {"unit_kind": HENCHMAN, "henchman_id": member.id, "group_id": member.group_id}
        alive = not member.dead and not member.group.dead
        holders.append(Holder(f"henchman:{member.id}", member.group.warband_id, member.name, columns, alive, 0, worth))
    return holders


@dataclass
class History:
    campaign: Campaign
    holders: list[Holder]
    fought: dict[str, list[Fought]]
    kills: list[BattleKill]  # the campaign's live take-downs in the window, oldest battle first


def _in_window(campaign: Campaign, prefix: str = "") -> dict[str, Any]:
    return {
        f"{prefix}flow_type": Battle.FLOW_TYPE_NORMAL,
        f"{prefix}status": Battle.STATUS_ENDED,
        f"{prefix}ended_at__gte": campaign.accolades_from,
    }


def _fought(campaign: Campaign, warband_ids: list[int]) -> dict[str, list[Fought]]:
    places = (
        on_record()
        .filter(warband_id__in=warband_ids, **_in_window(campaign, "battle__"))
        .select_related("battle")
        .only("selected_unit_keys_json", "unit_information_json", "postbattle_json", "battle__ended_at")
        .order_by("battle__ended_at", "battle_id")
    )
    fought: dict[str, list[Fought]] = defaultdict(list)
    for place in places:
        info = place.unit_information_json if isinstance(place.unit_information_json, dict) else {}
        injured = injured_results(place.postbattle_json)
        selected = place.selected_unit_keys_json if isinstance(place.selected_unit_keys_json, list) else []
        for key in dict.fromkeys(entry for entry in selected if isinstance(entry, str)):
            entry = info.get(key)
            result = injured.get(key, {})
            out = isinstance(entry, dict) and bool(entry.get("out_of_action"))
            survived = bool(result.get("serious_injury_rolls")) and not result.get("dead")
            fought[key].append(Fought(place.battle_id, place.battle.ended_at or campaign.accolades_from, out, survived))
    return fought


def read_history(campaign: Campaign, warband_ids: list[int]) -> History:
    """Their units and what the campaign accolades count of them: five queries."""
    holders = _unit_holders(campaign.id, warband_ids) + _member_holders(warband_ids)
    kills = (
        BattleKill.objects.filter(campaign_id=campaign.id, voided_at__isnull=True, **_in_window(campaign, "battle__"))
        .select_related("battle")
        .only(*KILL_FIELDS, "battle__id", "battle__ended_at")
        .order_by("battle__ended_at", "battle_id", "id")
    )
    return History(campaign, holders, _fought(campaign, warband_ids), list(kills))
