"""The differences between catalogue kinds that are behaviour rather than data (IMP-79), as pass 1 did for units.

The generic views (views.py) call these hooks. `CatalogueHooks` is what specials need (skills write the groups holding
them, skill groups their order, who learns from them and their skills, spells a roll their lore doesn't hold yet): every row of the model with what its badges read, the list rule (merge.py),
a create that saves the serializer in the campaign, an edit that saves it, a delete of the entry. A create or an edit
may leave `write_warnings` on the entry it saved, which the answer carries (`warnings`). Items refuse deleting or reverting a house rule's
clone and any write of a beast's Animal item, and write through `items/writes.py`; bestiary entries write through
`bestiary/writes.py` (their Animal item too) and read their rows and details through `bestiary/selectors.py`, hired
swords and dramatis personae through `hirelings/writes.py` and `hirelings/selectors.py`; a race edit naming another
campaign is refused (BUG-147); shared item rules list the book's and the campaign's side by side.
"""

from typing import TYPE_CHECKING, Any

from django.db.models import Model, Q, QuerySet, RestrictedError
from django.http import QueryDict
from rest_framework.exceptions import APIException, NotFound, PermissionDenied
from rest_framework.request import Request
from rest_framework.serializers import BaseSerializer

from apps.bestiary import writes as bestiary_writes
from apps.bestiary.selectors import entry_details, with_items
from apps.campaigns.in_play import InPlayScope
from apps.hirelings import selectors as hireling_selectors
from apps.hirelings import writes as hireling_writes
from apps.hirelings.models import HirelingProfile
from apps.items import writes as item_writes
from apps.items.selectors import item_rows
from apps.plots import checks as plot_checks
from apps.plots import writes as plot_writes
from apps.skills import writes as skill_writes
from apps.skills.selectors import group_learners, group_skills, in_group_order
from apps.spells import prayers as spell_prayers
from apps.spells import rolls as spell_rolls
from apps.warband_templates.selectors import template_contents, template_details, template_rows

from . import merge
from .payloads import badge_joins
from .rows import BestiaryEntryBriefRowSerializer, WarbandTemplateSearchRowSerializer

if TYPE_CHECKING:
    from .kinds import CatalogueKindSpec

Serializer = BaseSerializer[Any]
HOUSE_RULE_ITEM = {
    "detail": "This item comes from a house rule and changes with it. Edit it (which detaches it from the rule), or"
    " change the house rule instead.",
    "code": "house_rule_item",
}  # BUG-51: deleting or reverting a generated clone would fight its rule; an edit detaches it (PR C's Calls)
ANIMAL_ITEM = {
    "detail": "This item is a bestiary beast's and changes with it. Edit, delete or revert the beast in the bestiary"
    " instead.",
    "code": "animal_item",
}  # the bestiary rewrite step 3: one item per beast, kept in step by the bestiary's writes


class CampaignRequired(APIException):
    status_code = 400
    default_detail = "campaign_id is required"
    default_code = "required"


class CatalogueHooks:
    def rows(self, kind: "CatalogueKindSpec") -> QuerySet[Any]:
        """Every row of the kind: what a list filters and the detail reads, with what its badges read (CAT-NEW-03)."""
        rows = kind.model._default_manager.all()
        return rows.select_related(*badge_joins()) if kind.versioned else rows

    def listed(
        self,
        kind: "CatalogueKindSpec",
        rows: QuerySet[Any],
        campaign_id: int | None,
        params: QueryDict,
        in_play: InPlayScope | None = None,
    ) -> QuerySet[Any]:
        """The filtered rows a list shows, in order: the book's, or the campaign's with the book entries it hasn't
        replaced or removed (merge.py; a kind without versions, by its name). `in_play`: what a row's links say is in
        play by (the campaign, or a shared body's settings)."""
        if campaign_id is None:
            return merge.book_rows(rows).order_by(*kind.order)
        if kind.versioned:
            merged = merge.campaign_list(kind, rows, campaign_id)
        else:
            merged = merge.campaign_rows(rows, campaign_id, kind.name_field)
        return merged.order_by(*merge.campaign_first(*kind.order))

    def row_serializer(self, kind: "CatalogueKindSpec", params: QueryDict) -> type[Serializer]:
        """The serializer of the list's rows (the bestiary's `?view=summary`)."""
        return kind.row_serializer

    def read(self, rows: QuerySet[Any], params: QueryDict) -> QuerySet[Any]:
        """The list's rows with what its serializer reads."""
        return rows

    def detail_rows(self, kind: "CatalogueKindSpec") -> QuerySet[Any]:
        """Entries with what the detail (and a write's answer) reads."""
        return self.rows(kind)

    def write_rows(self, kind: "CatalogueKindSpec") -> QuerySet[Any]:
        """Entries an edit or a delete may find."""
        return kind.model._default_manager.all()

    def missing_campaign(self) -> None:
        """A create that names no campaign: there is nothing to add it to."""
        raise NotFound("Not found")

    def check_edit_body(self, request: Request, entry: Any) -> None:
        """Runs before an edit (PUT, PATCH) loads the caller's access."""

    def refuse_write(self, entry: Any, action: str = "edit") -> None:
        """Runs once the caller is known to be a member, before the method's rule: an entry (the campaign's or the
        book's) `action` (edit, delete, revert, restore) may not touch."""

    def restorable(self, rows: QuerySet[Any]) -> QuerySet[Any]:
        """The archived and removed rows Settings → Archived lists (archived.py): those `restore` doesn't refuse."""
        return rows

    def create(self, serializer: Serializer, campaign_id: int) -> Model:
        entry: Model = serializer.save(campaign_id=campaign_id)
        return entry

    def update(self, entry: Any, serializer: Serializer) -> None:
        serializer.save()

    def delete(self, entry: Any) -> None:
        entry.delete()

    def back_to_book(self, campaign_id: int) -> None:
        """Runs after one of the campaign's entries went back to the book (a Revert, a removal restored)."""


class ItemHooks(CatalogueHooks):
    def read(self, rows: QuerySet[Any], params: QueryDict) -> QuerySet[Any]:
        return item_rows(rows)

    def detail_rows(self, kind: "CatalogueKindSpec") -> QuerySet[Any]:
        return item_rows()

    def refuse_write(self, entry: Any, action: str = "edit") -> None:
        if entry.bestiary_entry_id is not None:  # the bestiary writes it, with its beast (book entries too)
            raise PermissionDenied(ANIMAL_ITEM)
        if entry.generated_effect_key and action != "edit":  # an edit detaches the clone (versions.editable)
            raise PermissionDenied(HOUSE_RULE_ITEM)

    def restorable(self, rows: QuerySet[Any]) -> QuerySet[Any]:
        """Never a beast's Animal item (it comes back with its beast) or a house rule's clone."""
        return rows.filter(bestiary_entry__isnull=True).exclude(generated_effect_key__gt="")

    def create(self, serializer: Serializer, campaign_id: int) -> Model:
        return item_writes.create_item(campaign_id, serializer.validated_data)

    def update(self, entry: Any, serializer: Serializer) -> None:
        item_writes.update_item(entry, serializer.validated_data)

    def back_to_book(self, campaign_id: int) -> None:
        """The campaign's item-effect house rules apply to a book item again once its version or removal is gone."""
        from apps.campaigns.services.house_rules import resync_campaign  # campaigns -> items -> catalogue

        resync_campaign(campaign_id)


class BestiaryHooks(CatalogueHooks):
    """A list row carries the beast's item and prices; the pickers' list leaves out the descriptions and items they
    don't show (PERF-47): an additive query parameter, so the default list is unchanged."""

    def row_serializer(self, kind: "CatalogueKindSpec", params: QueryDict) -> type[Serializer]:
        """`?view=summary`: each row without its description and item; any other view is the default row."""
        return BestiaryEntryBriefRowSerializer if params.get("view") == "summary" else kind.row_serializer

    def read(self, rows: QuerySet[Any], params: QueryDict) -> QuerySet[Any]:
        return rows if params.get("view") == "summary" else with_items(rows)

    def detail_rows(self, kind: "CatalogueKindSpec") -> QuerySet[Any]:
        return entry_details()

    def create(self, serializer: Serializer, campaign_id: int) -> Model:
        return bestiary_writes.create_entry(campaign_id, serializer.validated_data)

    def update(self, entry: Any, serializer: Serializer) -> None:
        bestiary_writes.update_entry(entry, serializer.validated_data)


class HirelingProfileHooks(CatalogueHooks):
    """Hired swords and dramatis personae (apps/hirelings): their race and who may hire them with the list, their links
    with the detail, and writes that save their links too."""

    def __init__(self, model: type[HirelingProfile]) -> None:
        self.model = model

    def read(self, rows: QuerySet[Any], params: QueryDict) -> QuerySet[Any]:
        return hireling_selectors.profile_rows(rows)

    def detail_rows(self, kind: "CatalogueKindSpec") -> QuerySet[Any]:
        return hireling_selectors.profile_details(self.model)

    def create(self, serializer: Serializer, campaign_id: int) -> Model:
        return hireling_writes.create_profile(self.model, campaign_id, serializer.validated_data)

    def update(self, entry: Any, serializer: Serializer) -> None:
        hireling_writes.update_profile(entry, serializer.validated_data)


class SpellHooks(CatalogueHooks):
    """A roll another spell of its lore holds in the campaign is saved as none, and the answer says so: a lore has one
    spell on each roll (spells/rolls.py). A write that doesn't say whether it is a prayer takes its lore's answer, a
    new spell's or one moved to another lore (spells/prayers.py)."""

    def create(self, serializer: Serializer, campaign_id: int) -> Model:
        warnings = self._free_roll(serializer, campaign_id, None)
        self._prayer(serializer, campaign_id, None)
        entry = super().create(serializer, campaign_id)
        entry.write_warnings = warnings  # type: ignore[attr-defined]  # the answer's (views.answer)
        return entry

    def update(self, entry: Any, serializer: Serializer) -> None:
        entry.write_warnings = self._free_roll(serializer, entry.campaign_id, entry)
        self._prayer(serializer, entry.campaign_id, entry)
        super().update(entry, serializer)

    @staticmethod
    def _prayer(serializer: Serializer, campaign_id: int, editing: Any) -> None:
        data = serializer.validated_data
        lore = data.get("type", getattr(editing, "type", ""))
        moved = editing is None or lore.strip().casefold() != editing.type.strip().casefold()
        if "is_prayer" not in data and moved:
            data["is_prayer"] = spell_prayers.campaign_lore_is_prayer(campaign_id, lore, editing)

    def _free_roll(self, serializer: Serializer, campaign_id: int, editing: Any) -> list[str]:
        data = serializer.validated_data
        lore = data.get("type", getattr(editing, "type", ""))
        roll = data.get("roll", getattr(editing, "roll", None))
        holder = spell_rolls.campaign_roll_taken(campaign_id, lore, roll, editing)
        if holder is None:
            return []
        data["roll"] = None
        return [spell_rolls.taken_warning(holder, roll)]


class SkillHooks(CatalogueHooks):
    """A skill's create or edit may send the groups that hold it (`group_ids`: skills/writes.py)."""

    def create(self, serializer: Serializer, campaign_id: int) -> Model:
        group_ids = serializer.validated_data.pop("group_ids", None)
        entry = super().create(serializer, campaign_id)
        if group_ids is not None:
            skill_writes.set_skill_groups(entry, group_ids, campaign_id)  # type: ignore[arg-type]
        return entry

    def update(self, entry: Any, serializer: Serializer) -> None:
        group_ids = serializer.validated_data.pop("group_ids", None)
        super().update(entry, serializer)
        if group_ids is not None:
            skill_writes.set_skill_groups(entry, group_ids, entry.campaign_id)


class SkillGroupHooks(CatalogueHooks):
    """Skill groups list in their order (the core five, then by name) with who learns from each and its skills as the
    list's campaign's current entries (one query each); they write through skills/writes.py."""

    def listed(
        self,
        kind: "CatalogueKindSpec",
        rows: QuerySet[Any],
        campaign_id: int | None,
        params: QueryDict,
        in_play: InPlayScope | None = None,
    ) -> QuerySet[Any]:
        listed = in_group_order(super().listed(kind, rows, campaign_id, params, in_play))
        return listed.prefetch_related(group_learners(), group_skills(campaign_id))

    def detail_rows(self, kind: "CatalogueKindSpec") -> QuerySet[Any]:
        return self.rows(kind).prefetch_related(group_learners(), group_skills())

    def create(self, serializer: Serializer, campaign_id: int) -> Model:
        return skill_writes.create_group(campaign_id, serializer.validated_data)

    def update(self, entry: Any, serializer: Serializer) -> None:
        skill_writes.update_group(entry, serializer.validated_data)


class PlotHooks(CatalogueHooks):
    """Plots (a warband's path through a campaign): the detail and a write's answer carry the plot's scoring lines
    and its ladder, a list row doesn't, and a write answers with what the plot is missing (plots/checks.py warns;
    only broken data is refused)."""

    def detail_rows(self, kind: "CatalogueKindSpec") -> QuerySet[Any]:
        return self.rows(kind).prefetch_related("scoring_lines", "achievements")

    def create(self, serializer: Serializer, campaign_id: int) -> Model:
        plot = plot_writes.create_plot(campaign_id, serializer.validated_data)
        plot.write_warnings = plot_checks.warnings_for(plot)  # type: ignore[attr-defined]  # the answer's
        return plot

    def update(self, entry: Any, serializer: Serializer) -> None:
        plot_writes.update_plot(entry, serializer.validated_data)
        entry.write_warnings = plot_checks.warnings_for(entry)


class RaceHooks(CatalogueHooks):
    def check_edit_body(self, request: Request, entry: Any) -> None:
        sent = request.data.get("campaign_id")
        if sent and str(sent) != str(entry.campaign_id):  # an edit naming another campaign (BUG-147)
            raise NotFound("Not found")


class WarbandTemplateHooks(CatalogueHooks):
    """Warband templates (the templates plan, phase 1b; written by the editor's own routes, phase 4). A list row carries
    the warband types the template serves, each saying whether it is in play in the list's campaign, and with
    `?view=search` what it holds by name (Search everything); the detail reads the whole template. Nothing holds one
    (units keep a fighter's key), so a campaign's own is archived rather than deleted while a warband of the campaign
    uses it."""

    def listed(
        self,
        kind: "CatalogueKindSpec",
        rows: QuerySet[Any],
        campaign_id: int | None,
        params: QueryDict,
        in_play: InPlayScope | None = None,
    ) -> QuerySet[Any]:
        listed = super().listed(kind, rows, campaign_id, params, in_play)
        return template_rows(listed, in_play if in_play is not None else campaign_id)

    def row_serializer(self, kind: "CatalogueKindSpec", params: QueryDict) -> type[Serializer]:
        """`?view=search`: each row with its fighters', rules' and upgrades' names; any other view is the default."""
        return WarbandTemplateSearchRowSerializer if params.get("view") == "search" else kind.row_serializer

    def read(self, rows: QuerySet[Any], params: QueryDict) -> QuerySet[Any]:
        return template_contents(rows) if params.get("view") == "search" else rows

    def detail_rows(self, kind: "CatalogueKindSpec") -> QuerySet[Any]:
        return template_details(self.rows(kind))

    def delete(self, entry: Any) -> None:
        from apps.warband_templates.services.editor import users  # the registry imports the templates app

        if entry.campaign_id is not None and users(entry, entry.campaign_id):
            raise RestrictedError("A warband of the campaign uses this template.", set())
        entry.delete()


class ItemRuleHooks(CatalogueHooks):
    def listed(
        self,
        kind: "CatalogueKindSpec",
        rows: QuerySet[Any],
        campaign_id: int | None,
        params: QueryDict,
        in_play: InPlayScope | None = None,
    ) -> QuerySet[Any]:
        """The book's shared rules and the campaign's side by side: a campaign's rule overrides nothing."""
        scope = (
            Q(campaign__isnull=True) if campaign_id is None else Q(campaign_id=campaign_id) | Q(campaign__isnull=True)
        )
        return rows.filter(scope).order_by(*kind.order)

    def missing_campaign(self) -> None:
        raise CampaignRequired()
