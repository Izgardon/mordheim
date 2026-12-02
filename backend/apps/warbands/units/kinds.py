"""The unit kinds registry: heroes, henchmen groups and hired swords as data (design 0.28 §4.3).

Everything the three kinds share is written once in this package; each real difference between them is
a field here. Kinds hold no serializers (they are looked up by key in `apps.warbands.serializers`) so that
models, kinds and serializers don't import each other in a circle.
"""

from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from typing import Any, Literal

from django.db import models
from django.db.models import F, Prefetch, QuerySet

from apps.battles.services.taken_out import taken_out_count
from apps.warbands.models import (
    Henchman,
    HenchmenGroup,
    HenchmenGroupItem,
    HenchmenGroupSkill,
    HenchmenGroupSpecial,
    Hero,
    HeroItem,
    HeroSkill,
    HeroSpecial,
    HeroSpell,
    Hireling,
    HirelingItem,
    HirelingSkill,
    HirelingSpecial,
    HirelingSpell,
    LedgerAction,
    RosterUnit,
    Warband,
    fallen,
    on_roster,
)
from apps.warbands.prefetches import (
    alive_henchmen_prefetch,
    entries_array,
    entries_attr,
    item_detail_prefetches,
    item_links_prefetch,
)
from apps.warbands.utils.henchmen_level import HENCHMEN_LEVEL_THRESHOLDS, count_new_henchmen_level_ups
from apps.warbands.utils.hero_level import count_new_level_ups

from .hooks import HenchmenHooks, LeaderHooks, UnitHooks

UnitKindKey = Literal["hero", "henchmen_group", "hireling"]  # also the item-transfer source/target types

IN_A_HEROS_PLACE = {"hire_fee__kind": "replaces_hero"}  # a hireling who takes a hero's place (apps/hirelings/fees.py)
# Level-up advance code -> stat field.
STAT_FIELD_BY_ADVANCE: Mapping[str, str] = {
    "M": "movement",
    "WS": "weapon_skill",
    "BS": "ballistic_skill",
    "S": "strength",
    "T": "toughness",
    "W": "wounds",
    "I": "initiative",
    "A": "attacks",
    "Ld": "leadership",
}
HENCHMEN_ADVANCES = ("WS", "BS", "S", "I", "A", "Ld")


@dataclass(frozen=True)
class LinkSpec:
    """One loadout list: the join model that links a unit to catalogue entries (items, skills, ...)."""

    relation: str  # reverse accessor on the unit, e.g. "hero_skills"
    model: type[models.Model]  # join model, e.g. HeroSkill
    target: str  # catalogue foreign key on the join model, e.g. "skill"
    write_field: str  # the list's key in create and PATCH payloads, e.g. "skill_ids"
    log_entry: str | None = None  # loadout log entry type for entries a PATCH adds; None: not logged
    kept: tuple[str, ...] = ()  # the join row's own fields, in the payload and kept when a write resends the list

    @property
    def catalogue(self) -> Any:
        """The catalogue model the link points at, e.g. Skill."""
        return self.model._meta.get_field(self.target).related_model


@dataclass(frozen=True)
class RecruitSpec:
    """How recruiting and dismissing the kind is written to the ledger and the log."""

    trade_action: LedgerAction  # Recruit | Hire
    log_new: str
    log_remove: str
    client_may_seed_level_up: bool = False  # Lad's Got Talent creates the promoted hero with level_up=2


def _nobody_exempt(data: Mapping[str, Any]) -> bool:
    return False


@dataclass(frozen=True)
class CapSpec:
    """A hard cap on adding units of the kind directly: the only hard blocks William asked for (decision 12)."""

    setting: str  # CampaignSettings attribute
    default: int  # without campaign settings, or when the setting is empty
    noun: str  # for "Warband already has 6 heroes"
    code: str  # the 400's stable error code, e.g. "hero_cap_reached"
    counted: Callable[[QuerySet[Any]], QuerySet[Any]]  # the warband's units that count towards the cap
    exempt: Callable[[Mapping[str, Any]], bool] = _nobody_exempt  # a new unit that doesn't count
    others: Callable[[Warband], int] | None = None  # units of another kind in this kind's places


@dataclass(frozen=True)
class UnitKindSpec:
    key: UnitKindKey
    url_segment: str  # "heroes": paths and URL names stay as they are
    url_kwarg: str  # "hero_id": kept so reverse() callers don't change
    collection: str  # the kind's key in the sheet payload, e.g. "heroes"
    model: type[RosterUnit]
    parent_field: str  # the unit foreign key on the join models, e.g. "hero"
    items: LinkSpec
    skills: LinkSpec
    specials: LinkSpec
    spells: LinkSpec | None  # henchmen groups have no spells
    has_members: bool  # henchmen groups list their living members in every payload
    thresholds_setting: str  # CampaignSettings attribute holding the kind's XP table
    count_level_ups: Callable[[Any, Any, Any], int]  # (previous xp, new xp, thresholds) -> thresholds crossed
    has_no_level_ups: bool  # the unit's `no_level_ups` flag stops XP level-ups and spending them
    stat_advances: Mapping[str, str]  # level-up advance code -> stat field
    pick_advances: bool  # Skill / Spell / Special advances leave a pick to make later (the unit's PendingPicks)
    advance_log_type: str
    caster_traits: bool  # `caster` keeps the Wizard / Priest specials in step (Large applies to every kind)
    can_lead: bool  # heroes: one living leader per warband
    recruit: RecruitSpec
    cap: CapSpec | None
    unknown_type: str  # the dismiss log's fallback for a unit without a type
    killer: str  # the battle_kill column naming it as the killer: its take-downs (battles/services/taken_out.py)
    hired_from_catalogue: bool = False  # hirelings: `hire/` copies a hired sword or dramatis persona onto the warband
    row_annotations: Mapping[str, Any] = field(default_factory=dict)  # read with each unit's row for its payloads
    hooks: UnitHooks = field(default_factory=UnitHooks)  # differences that are behaviour (units/hooks.py)

    def links(self) -> tuple[LinkSpec, ...]:
        """The kind's loadout lists, in payload order: items, skills, specials, spells."""
        return tuple(link for link in (self.items, self.skills, self.specials, self.spells) if link)

    @property
    def objects(self) -> models.Manager[Any]:
        return self.model._default_manager

    def visible(self, units: QuerySet[Any]) -> QuerySet[Any]:
        """The units the roster shows, alive and not dismissed (`on_roster`): the one "visible units" rule."""
        return on_roster(units)

    def fallen(self, units: QuerySet[Any]) -> QuerySet[Any]:
        """The units the Hall of the Fallen remembers, dead and not dismissed (`fallen`); a henchmen group's are its
        members (`fallen_members`)."""
        return fallen(units)

    def fallen_members(self, warband: Warband) -> QuerySet[Any]:
        """A henchmen group kind's dead members, of the warband's groups still in it (each one remembered alone)."""
        groups = self.objects.filter(warband=warband, dismissed_at__isnull=True)
        return fallen(Henchman.objects.filter(group__in=groups)) if self.has_members else Henchman.objects.none()

    def with_loadout(self, units: QuerySet[Any], *, detail: bool, living_members: bool = True) -> QuerySet[Any]:
        """`units` read for their payloads in a fixed number of queries, whatever the roster and loadout size.

        Skills, specials and spells come with each unit's row (ordered JSON arrays); items are prefetched,
        with their properties and availabilities for the detail payload; henchmen groups' living members too.
        """
        entries = {
            entries_attr(link.relation): entries_array(link.model, self.parent_field, link.target, link.kept)
            for link in self.links()
            if link is not self.items
        }
        prefetch: list[str | Prefetch] = [item_links_prefetch(self.items.relation, self.items.model, self.parent_field)]
        if detail:
            prefetch += item_detail_prefetches(f"{self.items.relation}__item__")
        if self.has_members and living_members:
            prefetch.append(alive_henchmen_prefetch())
        loaded: QuerySet[Any] = units.annotate(**entries, **self.row_annotations).prefetch_related(*prefetch)
        return loaded

    def roster(self, warband: Warband, *, detail: bool) -> QuerySet[Any]:
        """The warband's visible units in id order, read for the summary or the detail payload."""
        units = self.visible(self.objects.filter(warband=warband)).select_related("race")
        return self.with_loadout(units, detail=detail).order_by("id")

    def detail_queryset(self) -> QuerySet[Any]:
        """Units read for a detail payload (PERF-23)."""
        return self.with_loadout(self.objects.select_related("race"), detail=True)


def _counted_hirelings(units: QuerySet[Any]) -> QuerySet[Any]:
    """The hired swords the cap counts: not blood-pacted, not dead or dismissed. A dramatis persona is outside it (one
    of each, which the hire warns about), and so is one in a hero's place (the heroes' cap counts him)."""
    return on_roster(units).filter(blood_pacted=False, kind="hired_sword").exclude(**IN_A_HEROS_PLACE)


def _count_new_hireling_level_ups(previous_xp, next_xp, thresholds=None) -> int:
    """A hired sword counts level-ups as a hero does (whole XP of a half-rate unit reaches a threshold), against
    the henchmen table when the campaign holds none usable: the same levels and gaps as henchmen by default
    (William, 12 Nov 2026)."""
    return count_new_level_ups(previous_xp, next_xp, thresholds, fallback=HENCHMEN_LEVEL_THRESHOLDS)


def _outside_the_cap(data: Mapping[str, Any]) -> bool:
    """A new blood-pacted hired sword, a dramatis persona or one in a hero's place doesn't count towards the
    hired-sword cap."""
    in_a_heros_place = (data.get("hire_fee") or {}).get("kind") == "replaces_hero"
    return bool(data.get("blood_pacted", False)) or data.get("kind") == "dramatis_persona" or in_a_heros_place


def in_heros_places(warband: Warband) -> int:
    """The hirelings on the roster in a hero's place (a fee that replaces a hero: the Priest of Morr), whom the
    heroes' cap counts."""
    return int(on_roster(Hireling.objects.filter(warband=warband, **IN_A_HEROS_PLACE)).count())


HERO = UnitKindSpec(
    key="hero",
    url_segment="heroes",
    url_kwarg="hero_id",
    collection="heroes",
    model=Hero,
    parent_field="hero",
    items=LinkSpec("hero_items", HeroItem, "item", "items"),
    skills=LinkSpec("hero_skills", HeroSkill, "skill", "skill_ids", log_entry="hero_skill"),
    specials=LinkSpec("hero_specials", HeroSpecial, "special", "special_ids", log_entry="hero_special"),
    spells=LinkSpec("hero_spells", HeroSpell, "spell", "spell_ids", log_entry="hero_spell", kept=("dc_change",)),
    has_members=False,
    thresholds_setting="hero_level_thresholds",
    count_level_ups=count_new_level_ups,
    has_no_level_ups=False,
    stat_advances=STAT_FIELD_BY_ADVANCE,
    pick_advances=True,
    advance_log_type="hero",
    caster_traits=True,
    can_lead=True,
    recruit=RecruitSpec(LedgerAction.RECRUIT, "new_hero", "remove_hero", client_may_seed_level_up=True),
    # living ones only (BUG-29), and the hirelings in a hero's place (the fees and skill lists step)
    cap=CapSpec("max_heroes", 6, "heroes", "hero_cap_reached", counted=on_roster, others=in_heros_places),
    unknown_type="Unknown Type",
    killer="killer_hero",
    row_annotations={"taken_out": taken_out_count("killer_hero")},
    hooks=LeaderHooks(),
)

HENCHMEN_GROUP = UnitKindSpec(
    key="henchmen_group",
    url_segment="henchmen-groups",
    url_kwarg="group_id",
    collection="henchmen_groups",
    model=HenchmenGroup,
    parent_field="henchmen_group",
    items=LinkSpec("henchmen_group_items", HenchmenGroupItem, "item", "items"),
    skills=LinkSpec("henchmen_group_skills", HenchmenGroupSkill, "skill", "skill_ids"),  # no loadout logs
    specials=LinkSpec("henchmen_group_specials", HenchmenGroupSpecial, "special", "special_ids"),
    spells=None,
    has_members=True,
    thresholds_setting="henchmen_level_thresholds",
    count_level_ups=count_new_henchmen_level_ups,
    has_no_level_ups=True,
    stat_advances={code: STAT_FIELD_BY_ADVANCE[code] for code in HENCHMEN_ADVANCES},
    pick_advances=False,
    advance_log_type="henchmen",
    caster_traits=False,
    can_lead=False,
    recruit=RecruitSpec(LedgerAction.RECRUIT, "new_henchmen_group", "remove_henchmen_group"),
    cap=None,  # group max_size and warband max_units only warn (decision 12, BUG-67)
    unknown_type="Unknown",
    killer="killer_group",  # its members' (dead and dismissed ones too); each member's own on his row
    hooks=HenchmenHooks(),
    row_annotations={"beast_kind": F("source_beast__kind")},  # a group recruited from a creature: its kind
)

HIRELING = UnitKindSpec(
    key="hireling",
    url_segment="hirelings",
    url_kwarg="hireling_id",
    collection="hirelings",
    model=Hireling,
    parent_field="hireling",
    items=LinkSpec("hireling_items", HirelingItem, "item", "items"),
    skills=LinkSpec("hireling_skills", HirelingSkill, "skill", "skill_ids", log_entry="hireling_skill"),
    specials=LinkSpec("hireling_specials", HirelingSpecial, "special", "special_ids", log_entry="hireling_special"),
    spells=LinkSpec(
        "hireling_spells", HirelingSpell, "spell", "spell_ids", log_entry="hireling_spell", kept=("dc_change",)
    ),
    has_members=False,
    # their own table (William, 7 Nov 2026: "hired sword max level up options in settings"), the henchmen table to
    # begin with: the same levels and gaps as henchmen (William, 12 Nov 2026), rolled on the hero advance table
    thresholds_setting="hired_sword_level_thresholds",
    count_level_ups=_count_new_hireling_level_ups,
    has_no_level_ups=True,
    stat_advances=STAT_FIELD_BY_ADVANCE,
    pick_advances=True,
    advance_log_type="hireling",
    caster_traits=True,
    can_lead=False,
    recruit=RecruitSpec(LedgerAction.HIRE, "new_hireling", "remove_hireling"),
    cap=CapSpec(
        "max_hired_swords",
        3,
        "hired swords",
        "hired_sword_cap_reached",
        counted=_counted_hirelings,
        exempt=_outside_the_cap,
    ),
    unknown_type="Unknown Type",
    killer="killer_hireling",
    row_annotations={"taken_out": taken_out_count("killer_hireling")},
    hired_from_catalogue=True,
)

KINDS: Mapping[UnitKindKey, UnitKindSpec] = {kind.key: kind for kind in (HERO, HENCHMEN_GROUP, HIRELING)}
KIND_BY_MODEL: Mapping[type[RosterUnit], UnitKindSpec] = {kind.model: kind for kind in KINDS.values()}
