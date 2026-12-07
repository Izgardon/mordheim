"""Runs every step in order and returns the files to write. Same inputs, same bytes."""

import re
from collections import Counter
from collections.abc import Collection
from pathlib import Path
from typing import Any

from catalogue_import.assignments import AssignmentLog, assign, build_assignments
from catalogue_import.availability import Context, Decisions
from catalogue_import.common import as_list, dump_json, load_json, loose_key, slugify
from catalogue_import.earliest import move_to_earliest, render_earliest
from catalogue_import.grading import build_settings, collect_evidence
from catalogue_import.groups import build_groups
from catalogue_import.hiring import HiringLog, build_who_can
from catalogue_import.injuries import build_d100_injuries, build_serious_injuries
from catalogue_import.item_overrides import (
    add_notes,
    mark_unwritten,
    set_own_rules,
    set_row_notes,
    set_row_prices,
    set_stats,
    tidy_ranges,
)
from catalogue_import.item_saves import set_saves
from catalogue_import.item_splits import as_printed, choose_items, read_splits, render_splits, split_rows
from catalogue_import.item_subtypes import file_miscellaneous, merge_subtypes
from catalogue_import.items import ItemLog, drop_other_names, mordheimer_items
from catalogue_import.mim import MimLog, MimReader, merge_duplicates, mim_item
from catalogue_import.new_groups import SkillGroups, build_skill_groups
from catalogue_import.own_rules import own_rules
from catalogue_import.pdf_report import render_pdf
from catalogue_import.pdf_warbands import (
    PDF_SOURCES,
    add_pages,
    add_price_rows,
    add_skill_groups,
    fold_variant_pages,
    give_page_rules,
    load_pdf_pages,
    page_item_rules,
    stub_items,
)
from catalogue_import.personae import Catalogue, build_personae, put_names_right
from catalogue_import.pointer_rules import check_answers, render_pointers, resolve_pointers
from catalogue_import.random_mutations import build_random_mutations, render_random
from catalogue_import.report import ReportData, render_report
from catalogue_import.rules import build_shared_rules, index_rules, reword_shared, word_item_rules
from catalogue_import.scenario_build import build_scenarios, render_scenarios
from catalogue_import.shared_specials import build_shared, load_shared, render_shared
from catalogue_import.single_use import set_single_use
from catalogue_import.skill_lists import SkillLists
from catalogue_import.snapshot import SNAPSHOT, load_snapshot
from catalogue_import.sources import ITEM_DATA, PACKAGE, Sources, load_sources
from catalogue_import.statements import PhraseReader
from catalogue_import.template_answers import VARIANTS
from catalogue_import.template_report import render_templates
from catalogue_import.templates import TemplateLog, build_templates, our_races_and_lores
from catalogue_import.warband_items import template_items
from catalogue_import.warbands import Resolver, build_warband_types, extra_rows

MIM_VARIANT = "Mutiny in Marienburg"


def name_keys(name: str) -> set[str]:
    """A name's loose key, plus each half of a "Trade Wagon/Stage Coach" style name."""
    parts = [name, *name.split("/")] if "/" in name else [name]
    return {loose_key(part) for part in parts if loose_key(part)}


def same_name_clusters(items: list[dict[str, Any]], whole: Collection[str] = ()) -> list[list[int]]:
    """Indexes of items that share a name once case, spacing and punctuation are ignored. A name in whole matches
    only as a whole ("Harpoon Gun/Crossbow" is not a Crossbow)."""
    parent = list(range(len(items)))

    def root(index: int) -> int:
        while parent[index] != index:
            index = parent[index]
        return index

    owner: dict[str, int] = {}
    for index, item in enumerate(items):
        keys = {loose_key(item["name"])} if item["name"] in whole else name_keys(item["name"])
        for key in sorted(keys):
            if key in owner:
                parent[root(index)] = root(owner[key])
            else:
                owner[key] = index
    clusters: dict[int, list[int]] = {}
    for index in range(len(items)):
        clusters.setdefault(root(index), []).append(index)
    return [members for members in clusters.values() if len(members) > 1]


def assign_slugs(items: list[dict[str, Any]], whole: Collection[str] = ()) -> list[list[dict[str, Any]]]:
    """Slugs from names: a MiM item sharing a mordheimer entry's name gets the MiM variant and suffix."""
    clusters = same_name_clusters(items, whole)
    for members in clusters:
        if any(items[i]["origin"] == "mordheimer" for i in members):
            for i in members:
                if items[i]["origin"] == "mim":
                    items[i]["variant"] = MIM_VARIANT
    taken: set[str] = set()
    for item in items:
        base = slugify(item["name"]) + ("-mim" if item["variant"] == MIM_VARIANT else "")
        slug, count = base, 1
        while slug in taken:
            count += 1
            slug = f"{base}-{count}"
        item["slug"] = slug
        taken.add(slug)
    return [[items[i] for i in members] for members in clusters]


class ItemDecisions:
    """overrides.json's decisions on who may buy mordheimer items, checked against the item names and the warband
    types: a name or slug that matches nothing stops the build rather than being skipped quietly."""

    def __init__(self, overrides: dict[str, Any], types: list[dict[str, Any]], items: list[dict[str, Any]]) -> None:
        self.overrides = overrides
        self.types = {row["slug"] for row in types}
        self.items = {item["name"] for item in items}

    def _check_item(self, key: str, name: str) -> None:
        if name not in self.items:
            raise ValueError(f"overrides.json {key}: no mordheimer item {name!r}")

    def warbands(self, key: str) -> Decisions:
        """An "item name -> {warbands, why}" key as item name -> (type slugs, why)."""
        decisions: Decisions = {}
        for name, entry in self.overrides.get(key, {}).items():
            self._check_item(key, name)
            unknown = [slug for slug in entry["warbands"] if slug not in self.types]
            if unknown:
                raise ValueError(f"overrides.json {key} {name!r}: no warband type {', '.join(unknown)}")
            decisions[name] = (list(entry["warbands"]), entry["why"])
        return decisions

    def kept(self, key: str) -> dict[str, str]:
        """An "item name -> why" key."""
        for name in self.overrides.get(key, {}):
            self._check_item(key, name)
        return dict(self.overrides.get(key, {}))


def _resolve_everything(sources: Sources, resolver: Resolver) -> None:
    """Runs every warband name through the resolver so the report lists all that needed help."""
    for kind, rows in (
        ("skills", sources.skills),
        ("hired swords", sources.hired_swords),
        ("dramatis personae", sources.personae),
    ):
        for row in rows:
            resolver.resolve_all(as_list(row.get("permittedWarbands")) + as_list(row.get("excludedWarbands")), kind)


def _base_key(name: str) -> str:
    """A name without its bracketed qualifier or a plural s: "Pike (Tileans)" and "Healing Herbs" give pike, healingherb."""
    return loose_key(re.sub(r"\(.*?\)", "", name)).removesuffix("s")


def display_names(types: list[dict[str, Any]]) -> dict[str, str]:
    """Type names for people, with the source code where several types share a name ("Night Goblins (WEB)")."""
    counts = Counter(row["name"] for row in types)
    return {
        row["slug"]: f"{row['name']} ({row['source_code']})" if counts[row["name"]] > 1 else row["name"]
        for row in types
    }


def seed_changes(
    seed_names: list[str], items: list[dict[str, Any]], dropped_on_purpose: Collection[str] = ()
) -> tuple[list[tuple[str, list[str]]], list[str]]:
    """Seed items found only under another name (with what they became), and seed items on neither list (the ones
    overrides.json drops are reported on their own)."""
    kept = set().union(*(name_keys(item["name"]) for item in items))
    renamed, dropped = [], []
    for name in seed_names:
        if name_keys(name) & kept or name in dropped_on_purpose:
            continue
        matches = [item["name"] for item in items if _base_key(item["name"]) == _base_key(name)]
        if matches:
            renamed.append((name, matches))
        else:
            dropped.append(name)
    return renamed, dropped


def _skill_groups(
    sources: Sources,
    types: list[dict[str, Any]],
    groups: list[dict[str, Any]],
    skill_lists: SkillLists,
    resolver: Resolver,
    who_can: dict[str, list[dict[str, Any]]],
    assignments: dict[str, list[dict[str, Any]]],
    log: AssignmentLog,
) -> SkillGroups:
    """Our skill rows as one skill per name in groups (new_groups.py): who-can.json keeps the hirelings (each group
    says who learns from it) and setting-assignments.json takes one row per skill."""
    chosen = sources.overrides.get("setting_assignments", {}).get("skills")
    grouped = build_skill_groups(
        sources,
        types,
        groups,
        skill_lists,
        resolver,
        who_can.pop("skills"),
        assignments["skills"],
        lambda rows: assign("skills", rows, sources.skills, log, chosen, sources.page_skill_settings),
    )
    assignments["skills"] = grouped.settings
    return grouped


def build(package: Path = PACKAGE, item_data: Path = ITEM_DATA) -> dict[str, str]:
    sources = load_sources(package, item_data)
    overrides = sources.overrides
    put_names_right(sources.personae, overrides.get("persona_names", {}))
    rows = sources.warbands + extra_rows(overrides.get("extra_warband_types", []))
    types = build_warband_types(rows, overrides.get("warband_type_names"), overrides.get("drop_warband_types"))
    resolver = Resolver(types, overrides.get("warband_aliases"))
    evidence = collect_evidence(types, sources)
    settings = build_settings(evidence, overrides.get("setting_grades", {}))
    groups, group_questions, group_answers = build_groups(types, sources, resolver)
    skill_lists = SkillLists(overrides, types, groups)
    sources.our_skills = skill_lists.apply(sources.our_skills)  # William's drops, additions and rewordings first
    shared = build_shared_rules(sources.items)
    wordings = overrides.get("item_rule_wordings", {})
    reword_shared(shared, wordings)  # William's wording for a shared rule (the Two-handed rule's shield save)
    index = index_rules(shared)
    names = display_names(types)
    decide = ItemDecisions(overrides, types, sources.items)
    ctx = Context(
        PhraseReader(resolver, groups),
        groups,
        names,
        chosen=decide.warbands("item_warbands"),
        added=decide.warbands("item_warbands_add"),
        exclusions=decide.warbands("item_exclusions"),
        kept=decide.kept("item_defaults_kept"),
    )
    item_log, mim_log = ItemLog(), MimLog()
    items = mordheimer_items(
        sources.items,
        overrides.get("keep_hidden_items", []),
        overrides.get("drop_items", []),
        index,
        ctx,
        item_log,
        overrides.get("item_names", {}),
    )
    reader = MimReader(resolver, groups)
    mim = [mim_item(item, sources.properties, index, reader, mim_log) for item in sources.mim_items]
    # a stub that duplicates a complete item of ours is left out, its price carried onto that item (15 Nov 2026)
    mim = merge_duplicates(mim, items, overrides.get("mim_merges", {}), mim_log)
    snapshot = load_snapshot(package / "sources" / SNAPSHOT.name)
    seed = [row for row in load_json(item_data / "standard-items.json") if isinstance(row, dict)]
    pdf_pages = load_pdf_pages(package / "sources" / PDF_SOURCES.name)  # the warbands read from their PDFs
    page_rules = page_item_rules(pdf_pages)  # shared item rules a page brings (Experimental Technology)
    shared = sorted(shared + page_rules, key=lambda rule: rule["slug"])
    index.update(index_rules(page_rules))  # before the templates' items, so an extra item may link one (Map)
    added = template_items(overrides, snapshot.pages, seed, sources.properties, types, groups, index)
    stubs = stub_items(pdf_pages, items + mim + added, types, index)
    # a page's row on one of our items (the Spiked Gauntlet) or on a stub the batch declares (Throwing Axes): after
    # the stubs are made, so a price row may name one
    add_price_rows(pdf_pages, items + mim + added + stubs, types)
    give_page_rules(pdf_pages, items + mim + added)  # a page's shared rule in place of ours (the Mordheim Map's)
    everything = items + mim + added + stubs
    for rule in page_rules:
        rule["used_by"] = sum({"rule": rule["slug"]} in item["rules"] for item in everything)
    word_item_rules(everything, wordings)  # an item's own wording of a reworded rule: dropped, or only what is its own
    add_notes(everything, overrides.get("item_notes", {}))
    set_row_notes(everything, overrides.get("item_row_notes", {}))
    set_row_prices(everything, overrides.get("item_row_prices", {}))
    set_own_rules(everything, overrides.get("item_own_rules", {}))
    set_stats(everything, overrides.get("item_stats", {}))  # what a weapon's rules print of its stats (1 Dec 2026)
    tidy_ranges(everything)  # "Close Combat", one spelling (the items audit, 7 Dec 2026)
    mark_unwritten(everything, overrides.get("rules_unwritten", {}))  # a warning where no book prints them
    set_saves(everything, overrides.get("item_saves", {}))  # what equipping it does to the save (18 Nov 2026)
    set_single_use(everything, overrides.get("single_use_items", []))  # what a battle uses up (26 Nov 2026)
    merge_subtypes(everything, overrides.get("item_subtypes", {}))  # one subtype per kind (25 Nov 2026)
    file_miscellaneous(everything, overrides.get("miscellaneous_subtypes", {}))  # six for them all (1 Dec 2026)
    splits = read_splits(everything, overrides.get("item_splits", {}))  # Club, Mace or Hammer as three (26 Nov 2026)
    items, everything = split_rows(items, splits), split_rows(everything, splits)
    drop_other_names(everything)  # a tag naming another item finds the wrong one (27 Nov 2026)
    same_names = assign_slugs(everything, overrides.get("whole_names", []))
    names_we_have = Catalogue(
        [item["name"] for item in everything],
        [row["name"] for row in sources.our_skills],
        overrides.get("persona_item_names", {}),
    )
    in_rules = (overrides.get("fees_in_rules", {}), overrides.get("upkeep_see_rules", {}))
    personae = build_personae(sources.personae, names_we_have, *in_rules)
    # ours read from their pages, which mordheimer lacks (apps/hirelings/data/dramatis-personae.json)
    sources.our_personae = sorted(personae + sources.our_extra_personae, key=lambda row: row["name"].lower())
    _resolve_everything(sources, resolver)
    assignment_log = AssignmentLog()
    assignments = build_assignments(sources, assignment_log)
    hiring_log = HiringLog()
    who_can = build_who_can(sources, resolver, groups, hiring_log, skill_lists)
    add_skill_groups(sources, pdf_pages, types, settings)  # the PDF pages' new skill groups, as our new groups
    sources.setting_grades = {row["slug"]: row["grade"] for row in settings}  # a group's lowest graded setting
    grouped = _skill_groups(sources, types, groups, skill_lists, resolver, who_can, assignments, assignment_log)
    folded = fold_variant_pages(pdf_pages, snapshot.pages, {page: [row["key"] for row in rows] for page, rows in VARIANTS.items()})  # fmt: skip
    add_pages(snapshot.pages, pdf_pages)
    template_log = TemplateLog()
    one_rule = load_shared()  # the shared specials (William, 5 Nov 2026)
    printed = as_printed(everything, splits)  # the lists find the original by its names, then sell one choice
    templates = build_templates(snapshot, types, resolver, printed, *our_races_and_lores(), template_log, one_rule)
    choose_items(templates, splits)
    check_answers(templates, sources.our_personae)
    pointers = resolve_pointers(templates, sources.our_personae, grouped.skills)  # the skill he starts with (7 Nov)
    # William, 27 Nov 2026: "always move skills, lores, items down to the earliest adopter" (earliest.py)
    moves = move_to_earliest(settings, types, groups, templates, sources, assignments, grouped.groups, everything)
    shared_specials = build_shared(one_rule, sources.our_hired_swords, sources.our_personae, snapshot.injuries)
    own = own_rules(one_rule, sources.our_hired_swords, sources.our_personae)  # each owner's own (5 Nov 2026)
    shared_specials["own_names"] = own.names()
    random_mutations = build_random_mutations(one_rule)  # the random mutation table (William, 5 Nov 2026)
    injuries = build_serious_injuries(snapshot.injuries)
    d100_injuries = build_d100_injuries()  # William's D100 table (1 Dec 2026)
    scenarios = build_scenarios()  # mordheimer's scenario pages (William, 24 Nov 2026)
    counts = {
        "settings": len(settings),
        "warband types": len(types),
        "warband groups": len(groups),
        "shared item rules": len(shared),
        "items (mordheimer)": len(items),
        "items (MiM)": len(mim),
        "items (warband templates)": len(added),
        "price rows": sum(len(item["availabilities"]) for item in everything),
        "skills": len(grouped.skills),
        "skill groups": len(grouped.groups),
        "skill group links": sum(len(group["skills"]) for group in grouped.groups),
        "serious injuries (D66)": len(injuries),
        "serious injuries (D100)": len(d100_injuries),
        "shared specials": len(shared_specials["specials"]),
        "random mutation results (D66)": len(random_mutations),
        "scenarios": len(scenarios["scenarios"]),
    }
    report = ReportData(
        counts,
        settings,
        types,
        groups,
        group_questions,
        group_answers,
        list(resolver.uses.values()),
        ctx.conflicts,
        same_names,
        mim,
        mim_log,
        item_log,
        seed_changes(sources.seed_names, everything, item_log.dropped + [split.original["name"] for split in splits]),
        shared,
        evidence.odd_grades,
        names,
        assignments,
        assignment_log,
        who_can,
        hiring_log,
        skill_lists.log,
        grouped,
        {
            "warband type": overrides.get("warband_type_names", {}),
            "dramatis persona": overrides.get("persona_names", {}),
        },
    )
    return {
        "settings.json": dump_json(settings),
        "warband-types.json": dump_json(types),
        "warband-groups.json": dump_json(groups),
        "item-rules.json": dump_json(shared),
        "items.json": dump_json(everything),
        "setting-assignments.json": dump_json(assignments),
        "who-can.json": dump_json(who_can),
        "skills.json": dump_json(grouped.skills),
        "skill-groups.json": dump_json(grouped.groups),
        "dramatis-personae.json": dump_json(sources.our_personae),
        "warband-templates.json": dump_json(templates),
        "serious-injuries.json": dump_json(injuries),
        "serious-injuries-d100.json": dump_json(d100_injuries),
        "shared-specials.json": dump_json(shared_specials),
        "random-mutations.json": dump_json(random_mutations),
        "scenarios.json": dump_json(scenarios),
        "import-report.md": "\n".join(
            [
                render_report(report),
                render_templates(templates, template_log, grouped.groups, groups),
                render_splits(splits),
                render_shared(one_rule) + own.render(),
                render_random(random_mutations, one_rule),
                render_pdf(pdf_pages, stubs, folded),
                render_pointers(pointers),
                render_earliest(moves),
                render_scenarios(scenarios),
            ]
        ),
    }
