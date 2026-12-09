"""Seeding the book's hired swords and dramatis personae from JSON (`apps/hirelings/data/`): seed_hired_swords and
seed_dramatis_personae read the same shape.

Each row is an object: `name`, `description` (fluff), the nine characteristics (a number, or as written: "D6", "-"), `armour_save` ("4+" or null),
`large`, `caster`, `spell_types` (the lores he casts from, which a hire's spell picker offers first, and where a
spell named in two lores is looked up first), `skills`, `specials`, `spells` (the spells he knows: his own under `spell_lore` where it is given,
else under "Hired Sword - <name>"; a spell line may name its own `lore`, for one whose spells come from several),
`lore_spells` (his own lore's spells, made in the book under `spell_lore` as `spells` are, which he casts from and
does not know: the Dark Maiden's Spells of Wrath) and `equipment` (`{"item", "quantity", "item_type"?, "shown_as"?}`,
the last the name his kit gives the item, or an item's name), and the hire terms in one object (`hired_sword`, or `dramatis_persona`): `hire_fee` and `upkeep_fee` (structured
fees, fees.py; or `hire_cost` and `upkeep_cost` in gold with a `*_cost_expression` kept as the note), `rating`,
`grade`, `race`, `unique_to`, `available_skill_types` and `available_special_skills` (held by his own group, "Hired
Sword - <name>", or by the group `skill_group` names with its `note`, which several rows may share: the Marks of
Manann), `hero_place` (he takes one of the heroes' places whatever his fee) and `starting_xp`; a dramatis persona's adds
`stays` ("always" or "one_battle") and `payment_note`.

Who may hire a row, its fees and the book's sentence come from the catalogue import (`out/who-can.json`, mordheimer's
by name) where it lists the row: its warband types and groups, its fee and upkeep (structured fees) and its hiring
sentence as `hire_note`; otherwise the row's own fees and its `unique_to` as the note. A row mordheimer's list lacks
may say who may hire it itself (`warbands`, the who-can lines' shape: `{"type": slug}` or `{"group": slug}`, each
`excluded` or not), so a hired sword only one warband may take is not seeded for everyone (William, 11 Nov 2026, of
the Dark Elf Corsairs' Specialists: "why cant specialists just be hired swords that only that warband can hire?");
with no `warbands` the row stays for everyone, as it always was.

Rows are upserted in the book by name (BUG-17). Links resolve against the book (`core/book_lookups.py`); a row's own
specials and spells the book lacks are created in it under "Hired Sword - <name>" ("Dramatis Persona - <name>"), and
its special skills go in a book skill group of that name, which joins the skill groups the row may take. `race` is matched to the
book's race of that name; the text is kept as `race_label` either way. The run is all or nothing.
"""

from collections import Counter
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.core.book_lookups import BookLookups
from apps.core.catalogue.cache import bump
from apps.core.seeding import (
    IMPORT_OUT,
    SettingAssignments,
    WhoCanLists,
    clean,
    parse_armour_save,
    parse_int,
    read_json_list,
    read_written_stats,
    upsert_global,
)
from apps.races.models import Race
from apps.skills.models import Skill
from apps.special.models import Special
from apps.special.owners import mark_beast_rules
from apps.special.prebattle import SKILL, SPECIAL, mark_book_rolls

from .fees import Fee, clean_fee, make_fee
from .models import STAYS, DramatisPersona, HiredSword, HirelingProfile
from .writes import write_links

FEES = ("hire", "upkeep")


def _no_extras(terms: dict[str, Any], label: str) -> dict[str, Any]:
    return {}


def _persona_terms(terms: dict[str, Any], label: str) -> dict[str, Any]:
    stays = clean(terms.get("stays")) or "always"
    if stays not in dict(STAYS):
        raise CommandError(f"{label}: stays is {stays!r}; use always or one_battle.")
    return {"stays": stays, "payment_note": clean(terms.get("payment_note"))}


@dataclass(frozen=True)
class SeedSpec:
    model: type[HirelingProfile]
    noun: str  # "Hired sword": messages
    path: Path  # the committed data
    terms: str  # the object holding a row's hire terms
    own_type: str  # what a row's own specials, spells and special skills are typed "<own_type> - <name>"
    settings_kind: str  # its rows' settings in the import's setting-assignments.json
    extras: Callable[[dict[str, Any], str], dict[str, Any]] = _no_extras  # the kind's own hire terms


HIRED_SWORDS = SeedSpec(HiredSword, "Hired sword", Path("apps/hirelings/data/hired-swords.json"), "hired_sword", "Hired Sword", "hired_swords")  # fmt: skip
DRAMATIS_PERSONAE = SeedSpec(
    DramatisPersona,
    "Dramatis persona",
    IMPORT_OUT
    / "dramatis-personae.json",  # mordheimer's and our own pages', made seed rows by the catalogue import (personae.py)
    "dramatis_persona",
    "Dramatis Persona",
    "dramatis_personae",
    _persona_terms,
)


class _Run:
    """One seeder run: the book's entries and races it links rows to, who may hire each, and what it did."""

    def __init__(self, spec: SeedSpec) -> None:
        self.spec = spec
        self.lookups = BookLookups(spec.own_type)
        self.who_can = WhoCanLists(spec.settings_kind)
        book_races = Race.objects.filter(campaign__isnull=True)
        self.races = {race.name.strip().lower(): race for race in book_races}
        self.settings = SettingAssignments(spec.settings_kind)  # each row's setting, from the catalogue import
        self.counts: Counter[str] = Counter()

    def seed(self, data: dict[str, Any]) -> None:
        name = clean(data.get("name"))
        if not name:
            return
        row, created = upsert_global(self.spec.model, {"name": name}, self.defaults(data, name))
        self.counts["created" if created else "updated"] += 1
        self.link(row, data)

    def defaults(self, data: dict[str, Any], name: str) -> dict[str, Any]:
        label = f"{self.spec.noun} '{name}'"
        terms = data.get(self.spec.terms) or {}
        skill_types = list(terms.get("available_skill_types") or [])
        named = terms.get("skill_group") or {}  # the book's name for his group and its terms: "Marks of Manann"
        group = clean(named.get("name")) or self.lookups.own_type_of(name)
        setting_id = self.settings.of(name)
        special = terms.get("available_special_skills", [])
        if self.lookups.special_skills(special, name, setting_id, group, clean(named.get("note"))):
            skill_types += [group] if group not in skill_types else []
        race_label = clean(terms.get("race"))
        return {
            **self.hire_terms(terms, name),
            "description": data.get("description", ""),
            "armour_save": parse_armour_save(data.get("armour_save")),
            "large": bool(data.get("large", False)),
            "caster": data.get("caster") or "No",
            "spell_picks": data.get("spell_picks"),  # how many he picks at hire; none: the usual one
            "available_spell_types": list(data.get("spell_types") or []),  # the lores he casts from
            **read_written_stats(data, label),  # as written ("D6", "-", "5*"); fail loudly (BUG-54)
            "rating": parse_int(terms["rating"]) if terms.get("rating") is not None else None,
            "grade": clean(terms.get("grade")),
            "race": self.races.get(race_label.lower()),
            "race_label": race_label,
            "available_skill_types": skill_types,
            "campaign_type_id": setting_id,
            "hero_place": bool(terms.get("hero_place", False)),  # in a hero's place whatever his fee
            "starting_xp": parse_int(terms.get("starting_xp"), 0),
            **self.spec.extras(terms, label),
        }

    def hire_terms(self, terms: dict[str, Any], name: str) -> dict[str, Any]:
        """Who may hire, the fees and the hiring sentence: the import's where it lists the row, else the row's own."""
        imported = self.who_can.of(name)
        if imported is None:
            fees = {f"{fee}_fee": self.own_fee(terms, fee, name) for fee in FEES}
            own = self.own_lines(terms, name)
            everyone = not any(not line.get("excluded") for line in own)  # only exclusions: everyone else may hire
            return {**fees, "for_everyone": everyone, "hire_note": clean(terms.get("unique_to"))}
        return {
            "hire_fee": self.checked(imported["hire_fee"], name),
            "upkeep_fee": self.checked(imported["upkeep_fee"], name),
            "for_everyone": imported["for_everyone"],
            "hire_note": imported["note"] or clean(terms.get("unique_to")),
        }

    def own_lines(self, terms: dict[str, Any], name: str) -> list[dict[str, Any]]:
        """The who-can lines a row names itself (`warbands`), for one mordheimer's list lacks; none while the warband
        types aren't seeded, when every row is for everyone."""
        lines = terms.get("warbands") or []
        return self.who_can.access.of(lines, name) if lines and self.who_can.access.ready else []

    def own_fee(self, terms: dict[str, Any], fee: str, name: str) -> Fee:
        """A row's own fee: its structured `<fee>_fee`, else its gold `<fee>_cost` with the `<fee>_cost_expression` as
        the note."""
        if terms.get(f"{fee}_fee") is not None:
            return self.checked(terms[f"{fee}_fee"], name)
        gold = terms.get(f"{fee}_cost")
        note = clean(terms.get(f"{fee}_cost_expression"))
        return make_fee(gold=parse_int(gold) if gold is not None else None, note=note)

    def checked(self, fee: Any, name: str) -> Fee:
        try:
            return clean_fee(fee)
        except ValueError as error:
            raise CommandError(f"{self.spec.noun} '{name}': {error}") from error

    def link(self, row: HirelingProfile, data: dict[str, Any]) -> None:
        """The row's links become the data's: each kind in one INSERT, through the catalogue's link builder."""
        links = self.lookups.links(data, row.name)
        imported = self.who_can.of(row.name)
        terms = data.get(self.spec.terms) or {}
        resolved = {
            "skill_ids": [skill.id for skill in links.skills],
            "special_ids": [special.id for special in links.specials],
            "spell_ids": [spell.id for spell in links.spells],
            "item_entries": [
                {"item_id": pk, "quantity": line.quantity, "material": line.material, "shown_as": line.shown_as}
                for pk, line in links.equipment.items()
            ],
            "warbands": imported["lines"] if imported else self.own_lines(terms, row.name),
        }
        write_links(row, resolved, replace=True)


def seed_profiles(spec: SeedSpec, paths: list[Path]) -> tuple[Counter[str], list[str]]:
    """Seed every file in one transaction; what was created and updated, and the warnings to print."""
    run = _Run(spec)
    with transaction.atomic():
        for path in paths:
            if not path.exists():
                run.lookups.warnings.append(f"  File not found: {path}")
                continue
            for data in read_json_list(path, f"{spec.noun.lower()} rows"):
                run.seed(data)
        mark_book_rolls(Special, SPECIAL)  # his own specials' and skills' pre-battle rolls (special/prebattle.py)
        mark_book_rolls(Skill, SKILL)
        mark_beast_rules()  # a beast's rule he holds too is general (special/owners.py)
        bump(None)  # every cached catalogue list shows the book (PERF-13)
    return run.counts, run.lookups.warnings


class SeedCommand(BaseCommand):
    """seed_hired_swords and seed_dramatis_personae: the committed file, or the files `--json` names."""

    spec: SeedSpec

    def add_arguments(self, parser):
        parser.add_argument(
            "--json", dest="json_paths", action="append", help="A JSON file to seed from. May be given more than once."
        )

    def handle(self, *args, **options):
        paths = [Path(path) for path in options.get("json_paths") or [self.spec.path]]
        counts, warnings = seed_profiles(self.spec, paths)
        for warning in warnings:
            self.stdout.write(self.style.WARNING(warning))
        self.stdout.write(
            self.style.SUCCESS(
                f"{self.spec.noun} import complete. Created: {counts['created']}, updated: {counts['updated']}."
            )
        )
