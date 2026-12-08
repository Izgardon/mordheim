"""Dramatis personae as our seeder reads them (``out/dramatis-personae.json``, next step 12), from mordheimer's.

Each of mordheimer's entries becomes one row in the shape ``seed_dramatis_personae`` reads (apps/hirelings/seeding.py):
its name, its fluff as the description, its profile, its special rules as specials, the skills and items its text
names (linked by name; a name the book lacks is left out with a warning), and its hire terms. A pair or a persona
with several guises (Ulli & Marquand, Luthor Wolfenbaum) takes the entry's own profile, else its first fighter's, and
lists the fighters in its description. Who may hire it, its fees and its hiring sentence come from ``who-can.json`` by
the same name; its fees here are read the same way (fees.py), for a seed run without the import's lists. One
who stays a single battle (a "Wanderer") says so; its spell lists ("knows all six Prayers of Sigmar") are kept as a special.
"""

import re
from typing import Any

from catalogue_import.common import unique
from catalogue_import.fees import in_his_rules, read_fee, upkeep_in_his_rules
from catalogue_import.text import clean_inline

STATS = {
    "m": "movement",
    "ws": "weapon_skill",
    "bs": "ballistic_skill",
    "s": "strength",
    "t": "toughness",
    "w": "wounds",
    "i": "initiative",
    "a": "attacks",
    "ld": "leadership",
}
LABELS = {short: "Ld" if short == "ld" else short.upper() for short in STATS}
NAMED = re.compile(r"<(Tooltip|a)\b[^>]*>(.*?)</\1>", re.S | re.I)
CASTERS = ("Wizard", "Priest")
DIFFICULTY = re.compile(r"^Difficulty: (\d+)\s*")  # a rule written as a spell (the Crow Master's Decay of Ages)
# mordheimer's slips in a rule's words, put right (the audit of 7 Dec 2026)
SLIPS = {"a single enemy spell spell per turn": "a single enemy spell per turn"}  # the Truthsayer's staff
FLAVOUR = re.compile(r"^\*[^*\n]+\*$")  # a paragraph the site sets in italics: the spell's flavour
ONE_BATTLE = re.compile(r"\bwanderers?\b|for the duration of (?:the|one|a) battle|only ever stays", re.I)


def stat(value: object) -> int | str:
    """A characteristic as written, the way a template fighter's is (template_fighters.profile): a whole number, else
    the value as the book prints it ("D6", "D3", "5*", "-"), which the seeder keeps as a written stat (the data check,
    30 Nov 2026: Belandysh's D6s and the Headless Horseman's "-" were read as 0). A blank is "-"."""
    if isinstance(value, int) and not isinstance(value, bool):
        return value
    text = str(value).strip().replace("–", "-") if value is not None else ""
    return int(text) if text.isdigit() else text or "-"


def other_profiles(blocks: list[dict[str, Any]]) -> str:
    """A persona's profiles after his own (his mount: Belandysh's Tol'Agath, Maglah Khan's Giant Wolf), as lines in
    his description with a line saying the player adds it himself (William, 1 Dec 2026: "Yes fix stats and just add
    to description with a line saying they will need to add it"): a hire holds one profile."""
    lines = []
    for block in blocks:
        title = clean_inline(str(block.get("title") or "")) or "Second profile"
        profile = ", ".join(f"{LABELS[short]} {stat(block.get(short))}" for short in STATS)
        lines.append(f"{title}: {profile}.")
    if not lines:
        return ""
    names = " and ".join(clean_inline(str(block.get("title") or "")) or "this" for block in blocks)
    return "\n".join([*lines, f"You need to add {names}'s profile yourself: a hire holds only his own."])


def _name(text: str) -> str:
    """A linked name, cleaned: mordheimer's broken links leave an attribute's tail ("...game\">Whip Master")."""
    return clean_inline(text.rsplit('">', 1)[-1])


def named(snippet: object) -> list[str]:
    """The names a text links (``<Tooltip>Dodge</Tooltip>``, ``<a ...>Righteous Fury</a>``), in order, once each."""
    return unique([_name(name) for _tag, name in NAMED.findall(str(snippet or "")) if _name(name)])


PLAIN_LIST = re.compile(r",\s*(?:and\s+)?|\s+and\s+")
SHORT_NAME = 40  # a plain list's names; anything longer is prose


def listed_skills(snippet: object) -> list[str]:
    """The skills a text names: its links, else a plain list after its colon ("the following skills: Horse Archer,
    Pistolier and Strongman."), prose left out."""
    linked = named(snippet)
    text = clean_inline(str(snippet or ""))
    if linked or ":" not in text:
        return linked
    names = [name.strip() for name in PLAIN_LIST.split(text.rsplit(":", 1)[1].strip().rstrip("."))]
    return unique([name for name in names if name[:1].isupper() and len(name) <= SHORT_NAME and "(" not in name])


def _fighters(entry: dict[str, Any]) -> list[dict[str, Any]]:
    return [fighter for fighter in entry.get("fighters") or [] if isinstance(fighter, dict)]


def _first(entry: dict[str, Any], key: str) -> Any:
    """The entry's own value, else its first fighter's that has one."""
    if entry.get(key):
        return entry[key]
    return next((fighter[key] for fighter in _fighters(entry) if fighter.get(key)), None)


def _description(entry: dict[str, Any]) -> str:
    parts = [clean_inline(entry.get("flavour"))]
    for fighter in _fighters(entry):
        parts.append(f"{clean_inline(fighter.get('name'))}: {clean_inline(fighter.get('flavour'))}")
    return "\n\n".join(part for part in parts if part)


def _rules(entry: dict[str, Any]) -> list[dict[str, Any]]:
    rules = [rule for rule in entry.get("specialRules") or [] if isinstance(rule, dict)]
    for fighter in _fighters(entry):
        rules += [rule for rule in fighter.get("specialRules") or [] if isinstance(rule, dict)]
    return rules


def _rule_text(text: str) -> str:
    """A rule's text, a rule written as a spell saying its difficulty once as a spell's does ("Difficulty 9. ...")
    and without the flavour the site sets in italics (the spells audit, 27 Nov 2026: L1)."""
    paragraphs = [part for part in text.split("\n\n") if not FLAVOUR.match(part.strip())]
    text = "\n\n".join(paragraphs)
    for slip, right in SLIPS.items():
        text = text.replace(slip, right)
    return DIFFICULTY.sub(lambda found: f"Difficulty {found.group(1)}. ", text, count=1)


def _specials(entry: dict[str, Any], rules: list[dict[str, Any]]) -> list[dict[str, str]]:
    specials = [
        {"name": clean_inline(rule.get("rulename")), "description": _rule_text(clean_inline(rule.get("ruleFull")))}
        for rule in rules
        if clean_inline(rule.get("rulename"))
    ]
    spells = clean_inline(entry.get("spells"))
    if spells:
        specials.append({"name": "Spells", "description": spells})
    return specials


def _caster(entry: dict[str, Any], specials: list[dict[str, str]]) -> str:
    """What he casts as: by his spells' words, else by a rule named Wizard or Priest (the Dark Emissary's, whose
    page lists no spells), else nothing."""
    spells = clean_inline(entry.get("spells")).lower()
    if spells:
        return "Priest" if "prayer" in spells else "Wizard"
    named = {special["name"].casefold() for special in specials}
    return next((caster for caster in CASTERS if caster.casefold() in named), "No")


def _stays(rules: list[dict[str, Any]]) -> str:
    """ "one_battle" for a persona who leaves after the battle (a Wanderer), else "always"."""
    text = " ".join(f"{rule.get('rulename', '')} {rule.get('ruleFull', '')}" for rule in rules)
    return "one_battle" if ONE_BATTLE.search(clean_inline(text)) else "always"


class Catalogue:
    """The item and skill names our book seeds, to link a persona's kit and skills by: a name as written, else its
    singular ("Swords", "Throwing Knives"); what still matches nothing stays in the persona's description.
    `aliases` (overrides.json "persona_item_names") is the name a kit prints -> our item it means, for a kit name
    that is ours under another word (Heinrich 'Altdorf' Schmidt's Whip is our Steel Whip)."""

    def __init__(self, items: list[str], skills: list[str], aliases: dict[str, str] | None = None) -> None:
        self.items = {name.lower(): name for name in items}
        self.skills = {name.lower(): name for name in skills}
        for printed, ours in (aliases or {}).items():
            if ours not in items:
                raise ValueError(f"overrides.json persona_item_names: no item {ours!r}")
            self.items[printed.lower()] = ours

    @staticmethod
    def find(known: dict[str, str], name: str) -> str | None:
        key = name.lower()
        for candidate in (key, re.sub(r"ves$", "fe", key), key.removesuffix("s")):
            if candidate in known:
                return known[candidate]
        return None

    def split(self, known: dict[str, str], names: list[str]) -> tuple[list[str], list[str]]:
        """(the names it links, in its spelling; the names it lacks)."""
        found = [self.find(known, name) for name in names]
        return unique([name for name in found if name]), [
            name for name, hit in zip(names, found, strict=True) if not hit
        ]


def _unlinked(kit: list[str], skills: list[str]) -> str:
    lines = [f"{label}: {', '.join(names)}." for label, names in (("Also carries", kit), ("Also has", skills)) if names]
    return "\n".join(lines)


def persona_row(
    entry: dict[str, Any],
    catalogue: Catalogue,
    in_rules: dict[str, str] | None = None,
    upkeep_rules: dict[str, str] | None = None,
) -> dict[str, Any]:
    """One of mordheimer's dramatis personae as a seed row (a hire fee in `in_rules` in his rules: fees.in_his_rules;
    an upkeep in `upkeep_rules` in them: fees.upkeep_in_his_rules)."""
    name = clean_inline(entry.get("name"))
    unique_to = clean_inline(entry.get("permissiontext")).strip('"“” ')
    hire = read_fee(entry.get("cost"), upkeep=False)
    if name in (in_rules or {}):
        hire = in_his_rules(hire, unique_to)
    statblock = _first(entry, "statblock") or {}
    others: list[dict[str, Any]] = []
    if isinstance(statblock, list):  # several profiles (a horde, a rider and his mount): the first is his
        blocks = [profile for profile in statblock if isinstance(profile, dict)]
        statblock, others = (blocks[0], blocks[1:]) if blocks else ({}, [])
    rules = _rules(entry)
    specials = _specials(entry, rules)
    kit, other_kit = catalogue.split(catalogue.items, [name for name in named(_first(entry, "equipment")) if name.isprintable() and any(char.isalpha() for char in name)])  # fmt: skip
    skills, other_skills = catalogue.split(catalogue.skills, listed_skills(_first(entry, "skills")))
    return {
        "name": name,
        "description": "\n\n".join(
            part for part in (_description(entry), other_profiles(others), _unlinked(other_kit, other_skills)) if part
        ),
        **{field: stat(statblock.get(key)) for key, field in STATS.items()},
        "armour_save": None,
        "large": False,
        "caster": _caster(entry, specials),
        "specials": specials,
        "skills": skills,
        "spells": [],
        "equipment": [{"item": item, "quantity": 1} for item in kit],
        "dramatis_persona": {
            "hire_fee": hire.fee,
            "upkeep_fee": (
                upkeep_in_his_rules() if name in (upkeep_rules or {}) else read_fee(entry.get("upkeep"), upkeep=True)
            ).fee,
            "rating": entry.get("rating") if isinstance(entry.get("rating"), int) else None,
            "grade": clean_inline(str(entry.get("grade") or "")),
            "race": clean_inline(str(entry.get("race") or "")).title(),
            "unique_to": unique_to,
            "stays": _stays(rules),
            "payment_note": "",
        },
    }


def build_personae(
    personae: list[dict[str, Any]],
    catalogue: Catalogue,
    in_rules: dict[str, str] | None = None,
    upkeep_rules: dict[str, str] | None = None,
) -> list[dict[str, Any]]:
    """``out/dramatis-personae.json``: every one of mordheimer's dramatis personae, by name."""
    rows = [
        persona_row(entry, catalogue, in_rules, upkeep_rules) for entry in personae if clean_inline(entry.get("name"))
    ]
    return sorted(rows, key=lambda row: row["name"].lower())


def put_names_right(personae: list[dict[str, Any]], names: dict[str, str]) -> None:
    """William's names for mordheimer's dramatis personae (overrides.json "persona_names", the review, 5 Nov 2026: one
    casing, "Aenur, the Sword of Twilight", "The Crow Master"), set on the source's rows before anything reads them,
    so the seed rows, who may hire them and their settings all name them so; one naming nobody stops the build."""
    found = set()
    for entry in personae:
        name = clean_inline(entry.get("name"))
        if name in names:
            entry["name"] = names[name]
            found.add(name)
    missing = sorted(set(names) - found)
    if missing:
        raise ValueError(f"overrides.json persona_names: no dramatis persona {', '.join(missing)}")
