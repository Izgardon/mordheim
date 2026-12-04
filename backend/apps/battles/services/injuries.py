"""The serious injury tables and what each result does (decision 7, BUG-47, BATL-TWEAK-05).

The server owns the tables: a draft's roll keeps its dice and its tick (`apply`), and the server fills in the result
and its effect. Simple results are applied at the Injuries step's Next when ticked: dead, a characteristic -1 with the
injury as a special of its name (William, 1 Dec 2026: "the characteristic loss ones should also give a special"), a
named special such as Old Battle Wound, Survives Against the Odds' Experience, Robbed's every item, and Madness's
special once its follow-up D6 is in (William, 1 Dec 2026: "Yeah let's automate those"). The rest (Captured, Sold to
the Pits, Multiple Injuries, Bitter Enmity, the follow-up rolls) are flagged to apply by hand, and After the battle's
Still to do lists them (postbattle/still_to_do.py). Only a unit's last roll counts (earlier ones were re-rolled); finalise writes one log per unit with
that roll, the re-rolls and what was applied. The D66 table is the book's (the catalogue import's
`out/serious-injuries.json`, from mordheimer's snapshot), its results named as the book names them; the D100 table is
William's (1 Dec 2026, the import's `out/serious-injuries-d100.json`), named and worded as he wrote it; its 100,
Mutation, takes a follow-up D66 on the random
mutation table, kept on the roll, whose special it grants (random_mutations.py). A named special is the book's general
one typed "Injury" (seeded with the book's rule text by seed_spells_and_special), never a warband's, hired sword's or
dramatis persona's own rule of the name, nor another general rule of it (the shared Trait Hardened); a campaign gets
its own only for a name the book has none of.

A result that keeps the unit out of games carries a hint, `misses` (the games, and the dice when the book rolls for
them: Deep Wound's D3): postbattle offers it as the unit's missing games, set at finalise only when the player ticks
it (services/postbattle/missing.py). Smashed Leg and Arm Wound miss the next game on most of their second rolls.
"""

from dataclasses import dataclass, field
from functools import cache
from typing import Any

from django.db.models import F, Q

from apps.core.catalogue import cache as catalogue_cache
from apps.core.seeding import IMPORT_OUT, read_json_list
from apps.special.categories import book_category
from apps.special.kinds import BANE, GENERAL, INJURY, book_kind
from apps.special.models import Special

from .random_mutations import mutation_special

DEAD = {"kind": "dead"}
NONE = {"kind": "none"}
MANUAL = {"kind": "manual"}
# William, 1 Dec 2026, of Survives Against the Odds, Madness and Robbed: "Yeah let's automate those"
SURVIVES = {"kind": "xp", "xp": 1}  # "He gains +1 Experience."
ROBBED = {"kind": "robbed"}  # "all his weapons, armour and equipment are lost": every item he carries, a mount too
# "Roll a D6. On a 1-3 the warrior suffers from stupidity; on 4-6 the warrior suffers from frenzy from now on.": a
# follow-up D6 on the roll (`madness`), whose special he gains (the shared Stupidity or Frenzy)
MADNESS = {
    "kind": "madness",
    "follow_up": {
        "dice": "D6",
        "results": [{"low": 1, "high": 3, "special": "Stupidity"}, {"low": 4, "high": 6, "special": "Frenzy"}],
    },
}
# the D100's 100: a follow-up D66 on the random mutation table, kept on the roll (`mutation`), gives a special
MUTATION = {"kind": "mutation"}


def _stat(name: str, injury: str) -> dict[str, Any]:
    """A characteristic lost, and the injury as a special of its name (William, 1 Dec 2026: "the characteristic loss
    ones should also give a special")."""
    return {"kind": "stat", "stat": name, "change": -1, "special": injury}


def _special(name: str) -> dict[str, Any]:
    return {"kind": "special", "special": name}


def _misses(games: int, dice: str | None = None) -> dict[str, Any]:
    """Applied by hand, and the unit misses `games` games (the book rolls `dice` for them)."""
    return {**MANUAL, "misses": {"games": games, **({"dice": dice} if dice else {})}}


def _copy(effect: dict[str, Any]) -> dict[str, Any]:
    """A copy of the effect the caller may change, its hint too."""
    return {key: dict(value) if isinstance(value, dict) else value for key, value in effect.items()}


_D66_RANGES: list[tuple[int, int, str, dict[str, Any]]] = [
    (11, 15, "Dead", DEAD),
    (16, 21, "Multiple Injuries", MANUAL),  # roll D6 times more
    (22, 22, "Leg Wound", _stat("movement", "Leg Wound")),
    (23, 23, "Arm Wound", _misses(1)),
    (24, 24, "Madness", MADNESS),
    (25, 25, "Smashed Leg", _misses(1)),
    (26, 26, "Chest Wound", _stat("toughness", "Chest Wound")),
    (31, 31, "Blinded in One Eye", _stat("ballistic_skill", "Blinded in One Eye")),
    (32, 32, "Old Battle Wound", _special("Old Battle Wound")),
    (33, 33, "Nervous Condition", _stat("initiative", "Nervous Condition")),
    (34, 34, "Hand Injury", _stat("weapon_skill", "Hand Injury")),
    (35, 35, "Deep Wound", _misses(2, "D3")),
    (36, 36, "Robbed", ROBBED),
    (41, 55, "Full Recovery", NONE),
    (56, 56, "Bitter Enmity", MANUAL),
    (61, 61, "Captured", _misses(1)),
    (62, 63, "Hardened", _special("Hardened")),
    (64, 64, "Horrible Scars", _special("Horrible Scars")),
    (65, 65, "Sold to the Pits", MANUAL),  # he fights in the pits and rejoins: no missed game (William, 5 Nov)
    (66, 66, "Survives Against the Odds", SURVIVES),
]
# William's table (1 Dec 2026, the import's `out/serious-injuries-d100.json`); his sheet's 23-24 Arm Wound overlaps his
# 21-23 Smashed Leg, so 23 stays Smashed Leg
_D100_RANGES: list[tuple[int, int, str, dict[str, Any]]] = [
    (1, 14, "Dead", DEAD),
    (15, 20, "Multiple Injuries", MANUAL),
    (21, 23, "Smashed Leg", _stat("movement", "Smashed Leg")),
    (24, 24, "Arm Wound", _misses(1)),
    (25, 26, "Madness", MADNESS),
    (27, 28, "Smashed Leg", _misses(1)),
    (29, 31, "Chest Wound", _stat("toughness", "Chest Wound")),
    (32, 34, "Big City Shakes", _stat("leadership", "Big City Shakes")),
    (35, 37, "Blind in One Eye", _stat("ballistic_skill", "Blind in One Eye")),
    (38, 39, "Old Battle Wound", _special("Old Battle Wound")),
    (40, 42, "Nervous Condition", _stat("initiative", "Nervous Condition")),
    (43, 45, "Hand Injury", _stat("weapon_skill", "Hand Injury")),
    (46, 49, "Deep Wound", _misses(2, "D3")),
    (50, 74, "Full Recovery", NONE),
    (75, 77, "Robbed", ROBBED),
    (78, 80, "Bitter Enmity", MANUAL),
    (81, 85, "Captured", _misses(1)),
    (86, 88, "Hardened", _special("Hardened")),
    (89, 91, "Horrible Scars", _special("Horrible Scars")),
    (92, 94, "Sold to the Pits", MANUAL),
    (95, 97, "Survives Against the Odds", SURVIVES),
    (98, 99, "Really Survives Against the Odds", {"kind": "xp", "xp": 2}),  # "The warrior gains +2 Experience."
    (100, 100, "Mutation", MUTATION),
]


def _lookup(ranges: list[tuple[int, int, str, dict[str, Any]]], value: int) -> tuple[str, dict[str, Any]]:
    for low, high, label, effect in ranges:
        if low <= value <= high:
            return label, effect
    return "Check the serious injury chart manually", MANUAL


def describe_roll(roll_type: str, rolls: list[int]) -> dict[str, Any]:
    """The table's result for a roll (already validated): code, label, whether it suggests death, and its effect."""
    if roll_type == "d6":
        dead = rolls[0] <= 2
        label, effect = ("Dead", DEAD) if dead else ("Survives", NONE)
        code = str(rolls[0])
    elif roll_type == "d66":
        code = f"{rolls[0]}{rolls[1]}"
        label, effect = _lookup(_D66_RANGES, int(code))
    else:
        code = str(rolls[0]).zfill(2)
        label, effect = _lookup(_D100_RANGES, rolls[0])
    dead_suggestion = effect["kind"] == "dead"
    return {"result_code": code, "result_label": label, "dead_suggestion": dead_suggestion, "effect": _copy(effect)}


@dataclass
class InjuryOutcome:
    """What a unit's final roll does at finalise, and its log (None without a roll)."""

    dead: bool = False
    stat: str | None = None
    special: str | None = None
    mutation: tuple[str, str] | None = None  # the special a Mutation's follow-up gives: its name and type
    xp: int = 0  # Survives Against the Odds' Experience
    robbed: bool = False  # every item he carries is lost
    log: dict[str, Any] | None = field(default=None)


def madness_special(roll: int) -> str | None:
    """The special Madness's follow-up D6 gives, by the book's split."""
    results = MADNESS["follow_up"]["results"]  # type: ignore[index]
    return next((row["special"] for row in results if row["low"] <= roll <= row["high"]), None)


def _follow_up_special(effect: dict[str, Any], final: dict[str, Any]) -> str | None:
    """The special a follow-up roll gives: a Mutation's D66, Madness's D6; None until it is rolled."""
    if effect["kind"] == MUTATION["kind"]:
        return (final.get("mutation") or {}).get("special")
    if effect["kind"] == MADNESS["kind"]:
        return (final.get("madness") or {}).get("special")
    return None


def injury_outcome(result: dict[str, Any], unit_name: str) -> InjuryOutcome:
    """The effect of the unit's last roll when it is ticked; earlier rolls are logged as re-rolls. A Mutation or
    Madness applies once its follow-up names a special, and is left to apply by hand until then."""
    rolls = result.get("serious_injury_rolls") or []
    if not rolls:
        return InjuryOutcome()
    final, rerolls = rolls[-1], rolls[:-1]
    effect = final.get("effect") or MANUAL
    follow_up = effect["kind"] in (MUTATION["kind"], MADNESS["kind"])
    gives = _follow_up_special(effect, final)
    kinds = ("dead", "stat", "special", "xp", "robbed", *((MUTATION["kind"], MADNESS["kind"]) if gives else ()))
    applies = bool(final.get("apply", True)) and effect["kind"] in kinds
    log = {
        "unit_name": unit_name,
        **{key: final.get(key) for key in ("roll_type", "rolls", "result_code", "result_label", "dead_suggestion")},
        "effect": effect,
        "applied": applies,
        "apply_by_hand": effect["kind"] == "manual" or (follow_up and not gives),
        "rerolls": [roll.get("rolls", []) for roll in rerolls],
    }
    for key in ("mutation", "madness"):
        if final.get(key) and effect["kind"] == key:
            log[key] = {name: final[key].get(name) for name in ("rolls", "result_code", "name", "special")}
    if not applies:
        return InjuryOutcome(log=log)
    mutation = final.get("mutation") if effect["kind"] == MUTATION["kind"] else None
    gained = (str(gives), str((mutation or {}).get("special_type", ""))) if mutation else None
    return InjuryOutcome(
        dead=effect["kind"] == "dead",
        stat=effect.get("stat"),
        special=effect.get("special") or (gives if effect["kind"] == MADNESS["kind"] else None),
        mutation=gained,
        xp=int(effect.get("xp") or 0),
        robbed=effect["kind"] == ROBBED["kind"],
        log=log,
    )


def injury_special(name: str, campaign_id: int) -> Special:
    """The special an injury grants: the book's general special of that name typed "Injury" (or the campaign's
    version of it, CAT-TWEAK-03), else the campaign's own, created the first time (an injury, a bane unless the
    book's classification says otherwise) with the table's line, which an own row left without one is given too
    (William, 4 Dec 2026: a Leg Wound "doesnt have any description" where the book's weren't seeded). Never a warband's, hired sword's or dramatis persona's own rule of the
    name (the Hochland Bandits' Hardened, the Blood Sister's), and never another general rule of it either: the
    shared Trait Hardened the hired swords link is a different rule (William, 13 Nov 2026). One query to find it."""
    named = Q(name__iexact=name) & (Q(campaign__isnull=True) | Q(campaign_id=campaign_id))
    versions = Q(campaign_id=campaign_id, replaces__campaign__isnull=True, replaces__name__iexact=name)
    general = Special.objects.filter(owner_kind=GENERAL)
    order = (F("campaign_id").asc(nulls_first=True), F("archived_at").asc(nulls_first=True), "id")  # a live one first
    rows = list(general.filter(named | versions).order_by(*order))
    books = [row for row in rows if row.campaign_id is None]
    book = next((row for row in books if row.type == INJURY), None) or next(iter(books), None)
    if book is not None:
        return next((row for row in rows if row.replaces_id == book.id), book)
    own = next((row for row in rows if row.campaign_id is not None and row.name.lower() == name.lower()), None)
    text = special_texts().get(name.casefold(), "")
    if own is not None:
        if not own.description and text:
            # a campaign that rolled the injury before the book's specials were seeded got a row with no text
            own.description = text
            own.save(update_fields=["description"])
            catalogue_cache.bump(campaign_id, "specials")
        return own
    special = Special.objects.create(
        campaign_id=campaign_id,
        name=name,
        type=INJURY,
        kind=book_kind(name, BANE),
        category=book_category(name, INJURY),
        description=text,
    )
    catalogue_cache.bump(campaign_id, "specials")  # its specials list shows it (PERF-13, BUG-80)
    return special


def apply_stat_and_special(unit: Any, outcome: InjuryOutcome, campaign_id: int) -> list[str]:
    """Lower the unit's characteristic and grant the named special (a hero or hired sword); returns the changed
    unit fields."""
    fields: list[str] = []
    if outcome.stat and getattr(unit, outcome.stat) is not None:  # a written "D6" or "-" has no number to lower
        setattr(unit, outcome.stat, max(0, getattr(unit, outcome.stat) - 1))
        fields.append(outcome.stat)
    if outcome.special or outcome.mutation:
        if outcome.mutation:  # the special the random mutation table gives (random_mutations.py)
            special = mutation_special(*outcome.mutation, campaign_id)
        else:
            special = injury_special(outcome.special or "", campaign_id)
        links = unit.hero_specials if hasattr(unit, "hero_specials") else unit.hireling_specials
        if not links.filter(special=special).exists():
            links.create(special=special)
    return fields


def granted_specials() -> list[str]:
    """The specials the tables grant by name, which seed_spells_and_special seeds as the book's."""
    ranges = (*_D66_RANGES, *_D100_RANGES)
    return list(dict.fromkeys(effect["special"] for *_, effect in ranges if effect.get("special")))


@cache
def book_texts() -> dict[tuple[int, int], str]:
    """The book's line for each D66 result, by its roll range (the catalogue import's `out/serious-injuries.json`)."""
    return {(row["low"], row["high"]): row["text"] for row in read_json_list(IMPORT_OUT / "serious-injuries.json")}


@cache
def d100_texts() -> dict[tuple[int, int], str]:
    """William's line for each D100 result, by its roll range (the import's `out/serious-injuries-d100.json`)."""
    return {(row["low"], row["high"]): row["text"] for row in read_json_list(IMPORT_OUT / "serious-injuries-d100.json")}


@cache
def special_texts() -> dict[str, str]:
    """The line of each special the tables grant, by its name folded: the D66 result's (the book's) where it has one,
    else the D100's (William's: Big City Shakes, Blind in One Eye, the -1 Movement Smashed Leg)."""
    tables = injury_tables()
    return {
        row["effect"]["special"].casefold(): row["text"]
        for roll in ("d100", "d66")
        for row in tables[roll]
        if row["effect"].get("special") and row["text"]
    }


def _rows(
    ranges: list[tuple[int, int, str, dict[str, Any]]], texts: dict[tuple[int, int], str]
) -> list[dict[str, Any]]:
    return [
        {"low": low, "high": high, "label": label, "effect": _copy(effect), "text": texts.get((low, high), "")}
        for low, high, label, effect in ranges
    ]


def injury_tables() -> dict[str, list[dict[str, Any]]]:
    """The tables as postbattle shows them (IMP-52): each result's roll range (a d66 range runs over its codes),
    label, effect and its line (the D66's the book's, the D100's William's; the D6 has none). A d6 (henchmen, and
    hirelings on the henchman table) is Dead on 1-2."""
    d6 = [(1, 2, "Dead", DEAD), (3, 6, "Survives", NONE)]
    return {"d6": _rows(d6, {}), "d66": _rows(_D66_RANGES, book_texts()), "d100": _rows(_D100_RANGES, d100_texts())}
