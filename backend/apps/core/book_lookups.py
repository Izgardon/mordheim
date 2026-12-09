"""What the bestiary and hireling seeders resolve an entry's links against: the book's skills, specials, spells and
items (BUG-17), by name with apostrophes straightened, through the aliases their data uses for book names (BUG-54).
A hired sword's (or dramatis persona's) own specials and spells that the book lacks are created in it under "Hired
Sword - <name>" (or "Dramatis Persona - <name>"), his spells under his `spell_lore` where he has one ("Dark Magic",
the review, 5 Nov 2026: D3); his special skills are the book's of their names (created when it
lacks one) in a skill group of that name, which his skill access names (skill groups, phase 1a). A special of a shared
special's name or alias is the shared one (Fear for "Cause Fear"), unless William's list keeps that owner's apart under
a name of its own (special/shared.py). Any other special is the book's general one of its name (Wizard), unless the
list keeps his apart too (William, 27 Nov 2026: the Grandmother's Wizard names the four spells she starts with), else
the owner's own, never another owner's of the name (the coordinator, 5 Nov 2026: two owners share a rule only through
the shared specials list), named for him where others word it otherwise ("Hiring Fee (Johann the Knife)").
"""

import re
from dataclasses import dataclass
from typing import Any

from django.db.models import Model
from django.utils import timezone

from apps.core.seeding import parse_int
from apps.items.models import Item
from apps.skills.models import Skill, SkillGroup, SkillGroupSkill
from apps.special.categories import book_category
from apps.special.kinds import GENERAL, INJURY, WARBAND, book_kind, owner_kind_of
from apps.special.models import Special
from apps.special.shared import read_shared
from apps.spells.models import Spell
from apps.spells.prayers import is_prayer_lore
from apps.spells.rolls import book_roll_taken

SKILL_NAME_ALIASES = {  # the Knight of the White Wolf's skill under its book name (BUG-54)
    "ride warhorse": "ride [animal]",
}
SPELL_PREFIX = re.compile(r"^(\d+)\s*-\s*")  # "1 - Banishment": the Dark Mage's D6 roll (BUG-54)
SPELL_DIFFICULTY = re.compile(r"^Difficulty:? (\d+)\.?\s*")  # "Difficulty 8. ...": its dc, said once

EQUIPMENT_NAME_ALIASES = {
    "horse": "riding/draft horse",  # BUG-54
    "scythe": "double-handed weapon",  # a Priest of Morr's scythe is one (BUG-54)
    "throwing knife": "throwing knives/stars/axes",
    "throwing daggers": "throwing knives/stars/axes",
    "throwing stars": "throwing knives/stars/axes",
    "throwing axes": "throwing knives/stars/axes",  # one entry for all of them (William, 11 Nov 2026)
    "double-handed axe": "double-handed weapon",
    "two-handed sword": "double-handed weapon",
    "repeating crossbow": "repeater crossbow",
    "mining pick": "double-handed weapon",
    "pick": "double-handed weapon",
    "pickaxe": "double-handed weapon",
    "whip": "steel whip",  # as Heinrich 'Altdorf' Schmidt's (persona_item_names), never the Barbed Whip
    "scimitar": "sword",
    "longbow": "long bow",
    "shortbow": "short bow",
    "healing herb": "healing herbs",  # the catalogue import's name
    "gromril hammer": "hammer",  # what it is made of is in EQUIPMENT_MATERIALS: his copy reads "Gromril Hammer"
    "hammer of sigmar": "sigmarite warhammer",
    "holy water": "blessed water",
    "wolf cloak": "wolfcloak",
    "superior black powder": "superior blackpowder",
    "hardened leathers": "toughened leathers",
    "rope and hook": "rope & hook",
    "dark elf blade": "sword",  # what it is made of is in EQUIPMENT_MATERIALS: his copy reads "Dark Elf Sword"
}

# What the book makes a kit line of (weapon materials; `EQUIPMENT_NAME_ALIASES` stays a name-to-name map): the
# Runesmith Journeyman's gromril hammer is our Hammer made of gromril, and the Dark Elves' blade is
# our Sword made of the Dark Elf Blade. Every other material line (the Dwarf Treasure Hunter's, Aenur's, Bertha's,
# Dalla's, Leonardo's, Okrinok's) names Gromril Armour or Ithilmar Armour, which are items of their own.
EQUIPMENT_MATERIALS = {
    "gromril hammer": "gromril",
    # the Dark Elf Assassin's, the Corsairs' Beastmaster's and Sorceress's and Innominatus's blade: our Sword made
    # of the Dark Elves' own material, which reads "Dark Elf Sword" (weapon materials, 20 Nov 2026)
    "dark elf blade": "dark-elf-blade",
}


def equipment_material(line):
    """What the book makes an equipment line of: a material's slug, "" for a plain copy."""
    return EQUIPMENT_MATERIALS.get(lookup_key(line.get("item", "")), "")


def lookup_key(value):
    text = str(value or "").strip()
    if not text:
        return ""
    # Normalize mixed apostrophe encodings (including mojibake) from source docs.
    text = text.replace("â€™", "'")
    text = re.sub(r"[`\u0092\u2018\u2019]", "'", text)
    text = re.sub(r"\s+", " ", text)
    return text.lower()


def name_and_description(item):
    """Return (name, description) from either a plain string or a dict; curly apostrophes in the name are
    straightened, so "Jozun’s Decay" is stored and matched as "Jozun's Decay" (BUG-54)."""
    if isinstance(item, str):
        name, description = item, ""
    elif isinstance(item, dict):
        name, description = item.get("name", ""), item.get("description", "").strip()
    else:
        return "", ""
    return re.sub(r"[`‘’]", "'", name).strip(), description


def spell_fields(spell_item):
    """A hired sword's own spell: its name without the "N - " roll prefix, and the fields a book spell has, the
    difficulty its text opens with as its dc and not its text (the spells audit, 27 Nov 2026: L2)."""
    name, description = name_and_description(spell_item)
    prefix = SPELL_PREFIX.match(name)
    difficulty = SPELL_DIFFICULTY.match(description)
    return SPELL_PREFIX.sub("", name), {
        "description": SPELL_DIFFICULTY.sub("", description, count=1),
        "roll": int(prefix.group(1)) if prefix else None,
        "dc": difficulty.group(1) if difficulty else "",
    }


def shared_names(
    book: dict[tuple[str, str], Special],
) -> tuple[dict[str, tuple[str, Special | None]], dict[tuple[str, str], str], dict[tuple[str, str], str]]:
    """From the import's out/shared-specials.json: each shared special's name and alias -> its name and its book row
    of the name and type (None until seed_spells_and_special seeds it), (owner, his rule) -> the name of the rule kept
    his own, and (owner, his rule) -> the name of his own rule that others word otherwise ("Hiring Fee (Johann the
    Knife)", catalogue_import/own_rules.py)."""
    data = read_shared()
    names = {
        lookup_key(name): (entry["name"], book.get((entry["name"], entry["type"])))
        for entry in data["specials"]
        for name in (entry["name"], *entry["aliases"])
    }

    def by_owner(lines: list[dict[str, Any]]) -> dict[tuple[str, str], str]:
        return {(lookup_key(line["owner"]), lookup_key(line["rule"])): line["name"] for line in lines}

    return names, by_owner(data["apart"]), by_owner(data.get("own_names", []))


@dataclass(frozen=True)
class KitLine:
    """One line of a seeded entry's kit: how many copies, what the book makes it of (weapon materials; "" plain,
    which every line but the Runesmith Journeyman's gromril hammer and the Dark Elves' blade is) and the name his kit
    gives the item (`shown_as`; "" its own: the Warlock's Mace is his Staff, William, 27 Nov 2026)."""

    quantity: int
    material: str = ""
    shown_as: str = ""


@dataclass
class EntryLinks:
    """What a seeded entry links: its skills, specials and spells, and its equipment (item id -> its kit line)."""

    skills: list[Skill]
    specials: list[Special]
    spells: list[Spell]
    equipment: dict[int, KitLine]


class BookLookups:
    """One run's caches of the book's skills, specials and spells (by name) and items (by name and type, and by name),
    and the warnings the run prints: links it couldn't resolve and entries it created. An entry's own specials,
    spells and special skills are created under "<own_type> - <name>" ("Hired Sword - Dark Mage"), his spells under his
    `spell_lore` where he has one."""

    def __init__(self, own_type: str = "Hired Sword") -> None:
        self.own_type = own_type
        book = {"campaign__isnull": True}  # the book: every setting's rows
        self.skills = {lookup_key(row.name): row for row in Skill.objects.filter(**book)}
        # not a warband template fighter's own rules ("Warband - Mercenaries"): they stay the template's; nor the
        # injury tables' specials, worded for the injury: a Hardened of an owner's is the shared Trait, not that one
        specials = list(Special.objects.filter(**book).exclude(owner_kind=WARBAND).exclude(type=INJURY))
        # a general special (Wizard, a mount's rule) by name; an owner's own only by his type and its name, so
        # no owner takes another's rule of the name (two share one only through the shared specials list)
        self.specials = {lookup_key(row.name): row for row in specials if owner_kind_of(row.type) == GENERAL}
        self.own_specials = {
            (row.type, lookup_key(row.name)): row for row in specials if owner_kind_of(row.type) != GENERAL
        }
        self.shared, self.kept, self.own_names = shared_names({(row.name, row.type): row for row in specials})
        spells = list(Spell.objects.filter(**book))
        self.spells: dict[str, list[Spell]] = {}  # by name: every lore's spell of it, in the lores' order
        for row in spells:
            self.spells.setdefault(lookup_key(row.name), []).append(row)
        self.lore_spells = {(row.type, lookup_key(row.name)): row for row in spells}
        self.items: dict[tuple[str, str], Item] = {}
        self.item_names: dict[str, Item] = {}
        for item in Item.objects.filter(**book, archived_at__isnull=True):  # not the items the import dropped
            self.remember_item(item)
        self.warnings: list[str] = []

    def own_type_of(self, owner: str) -> str:
        """The type an entry's own special, spell or special skill is created under."""
        return f"{self.own_type} - {owner}"

    def remember_item(self, item: Item) -> None:
        self.items[(lookup_key(item.name), lookup_key(item.type))] = item
        self.item_names.setdefault(lookup_key(item.name), item)

    def skill(self, name: str, owner: str) -> Skill | None:
        key = lookup_key(name)
        found = self.skills.get(SKILL_NAME_ALIASES.get(key, key))
        if found is None:
            self.warnings.append(f"  Skill '{name}' not found for '{owner}'")
        return found

    def special(self, item: Any, owner: str) -> Special | None:
        """The shared special the item's name means (special/shared.py), or the book's general special of its name or
        of the name William's list keeps the owner's apart under ("Immune to Psychology (Belandysh)"), else the owner's
        own of that name, or of his name for a rule others word otherwise ("Hiring Fee (Johann the Knife)"), made when
        the book lacks it: its kind and category the book's classification gives the rule's name (Boons & Banes,
        special/categories.py) and its owner kind its type (special/kinds.py), each corrected on a row seeded before."""
        name, description = name_and_description(item)
        if not name:
            return None
        owned = (lookup_key(owner), lookup_key(name))
        kept = self.kept.get(owned)
        shared = None if kept else self.shared.get(lookup_key(name))
        if shared is not None:
            shared_name, row = shared
            if row is None:
                self.warnings.append(f"  Special '{name}' not found for '{owner}': {shared_name} isn't seeded yet")
            return row
        special = self._special(kept or self.own_names.get(owned) or name, description, owner)
        classified = kept or name  # one named for its owner is classified as the rule it is ("Hiring Fee")
        fields = {
            "kind": book_kind(classified, special.kind),
            "category": book_category(classified, special.type),
            "owner_kind": owner_kind_of(special.type),
        }
        changed = [field for field, value in fields.items() if getattr(special, field) != value]
        for field in changed:
            setattr(special, field, fields[field])
        if changed:
            special.save(update_fields=changed)
        return special

    def special_skills(
        self, items: list[Any], owner: str, setting_id: int | None = None, group_name: str = "", note: str = ""
    ) -> bool:
        """A hired sword's special skills, made sure of in the book and held by his own group ("Hired Sword -
        <name>", or the book's name for it, `group_name`: the Marks of Manann, which two priests share; in his
        setting, `setting_id`, so it is in play where he is: William, 27 Nov 2026); whether he has any. The group is
        learned by those whose skill access names it alone: open to no warband, its note `note`, else "<name> only"
        (William, 1 Dec 2026: it read "For everyone" on the Skills page)."""
        named = [(name, description) for name, description in map(name_and_description, items) if name]
        own: dict[str, Any] = {"campaign": None, "name": group_name or self.own_type_of(owner)}
        if not named:  # none left (the Runesmith's runes became a lore): his group leaves the Skills page
            SkillGroup.objects.filter(**own, archived_at__isnull=True).update(archived_at=timezone.now())
            return False
        group, _created = SkillGroup.objects.get_or_create(**own)
        terms = {
            "archived_at": None,
            "campaign_type_id": setting_id,
            "for_everyone": False,
            "learn_note": note or f"{owner} only",
        }
        changed = [field for field, value in terms.items() if getattr(group, field) != value]
        if changed:
            for field in changed:
                setattr(group, field, terms[field])
            group.save(update_fields=[field.removesuffix("_id") for field in changed])
        # a skill no other group holds is his own: it takes his wording (the Runesmith's Rune Use and its table)
        others = set(SkillGroupSkill.objects.exclude(group=group).values_list("skill_id", flat=True))
        skills = []
        made = {"campaign_type_id": setting_id}  # a skill the book lacks is made in his setting, as his group is
        for name, description in named:
            known = self.skills.get(lookup_key(name))
            his = known is not None and known.pk not in others
            skills.append(self._own(Skill, self.skills, lookup_key(name), name, description, owner, "skill", his, made))
        SkillGroupSkill.objects.bulk_create(
            [SkillGroupSkill(group=group, skill=skill) for skill in skills], ignore_conflicts=True
        )
        return True

    def spell(self, item: Any, owner: str, lore: str = "", lores: tuple[str, ...] = ()) -> Spell | None:
        """The book's spell of the item's name (in `lore`, the entry's `spell_lore`, when he has one: the Dark Mage's
        Shade Mount is his Dark Magic's, not the Sorcerous Society's Elemental Lore of Air's; else the one of his
        `lores` of the name, then the only one), else his own, created under `lore` (his spells as his source names
        them, the Dark Mage's "Dark Magic") or "<own_type> - <name>"."""
        name, fields = spell_fields(item)
        if not name:
            return None
        lore = lore.strip()
        spell = self.lore_spells.get((lore, lookup_key(name))) if lore else self._named(name, lores, owner)
        if spell is None:  # his own spell (the Dark Mage's six), as specials and skills are (BUG-54)
            spell_type = lore or self.own_type_of(owner)
            if book_roll_taken(spell_type, fields["roll"]):  # his lore keeps the first on each roll (spells/rolls.py)
                self.warnings.append(
                    f"  Spell '{name}' ({spell_type}): roll {fields['roll']} is taken, saved with none"
                )
                fields["roll"] = None
            spell = Spell.objects.create(name=name, type=spell_type, is_prayer=is_prayer_lore(spell_type), **fields)
            self.spells.setdefault(lookup_key(name), []).append(spell)
            self.lore_spells[(spell_type, lookup_key(name))] = spell
            self.warnings.append(f"  Created spell '{name}' ({spell_type}) for '{owner}'")
        return spell

    def _named(self, name: str, lores: tuple[str, ...], owner: str) -> Spell | None:
        """The book's spell of the name in one of his lores (the Priest of Morr's Hand of Morr is the Funerary Rites',
        not the Vampire Hunters' of Sylvania), else the only one of the name; of several, none his, the first, warned
        about."""
        rows = self.spells.get(lookup_key(name), [])
        his = [row for row in rows if row.type in lores]
        if his:
            return his[0]
        if len(rows) > 1:
            held = ", ".join(row.type for row in rows)
            self.warnings.append(f"  Spell '{name}' for '{owner}' is in {held}, none his lore: {rows[0].type}'s linked")
        return rows[0] if rows else None

    def equipment(self, line: dict[str, Any], owner: str) -> Item | None:
        """The item an equipment line names: by name and type when it gives a type, else by name (what the book
        makes it of is `equipment_material`)."""
        key = lookup_key(line.get("item", ""))
        alias, item_type = EQUIPMENT_NAME_ALIASES.get(key, key), lookup_key(line.get("item_type", ""))
        found = (self.items.get((alias, item_type)) if item_type else None) or self.item_names.get(alias)
        if found is None:
            self.warnings.append(f"  Equipment '{line.get('item')}' not found for '{owner}'")
        return found

    def links(self, data: dict[str, Any], owner: str) -> EntryLinks:
        """The skills, specials, spells and equipment a seeded entry lists, resolved in the book (its own specials and
        spells created there, and his lore's `lore_spells`, which he casts from and does not know); unresolved ones are
        warned about and left out, and two names for one shared special link it once."""
        specials = [special for item in data.get("specials", []) if (special := self.special(item, owner))]
        lore = str(data.get("spell_lore") or "")
        lores = tuple(str(name) for name in data.get("spell_types") or [])
        for item in data.get("lore_spells", []):
            self.spell(item, owner, _lore(item, lore))
        links = EntryLinks(
            skills=[skill for name in data.get("skills", []) if (skill := self.skill(name, owner))],
            specials=list(dict.fromkeys(specials)),
            spells=[
                spell for item in data.get("spells", []) if (spell := self.spell(item, owner, _lore(item, lore), lores))
            ],
            equipment={},
        )
        for equipment in data.get("equipment", []):
            line = {"item": equipment, "quantity": 1} if isinstance(equipment, str) else equipment
            item = self.equipment(line, owner)
            if item:  # an item listed twice keeps its last quantity
                quantity = parse_int(line.get("quantity"), 1)
                links.equipment[item.id] = KitLine(quantity, equipment_material(line), str(line.get("shown_as") or ""))
        return links

    def _special(self, name: str, description: str, owner: str) -> Special:
        """The book's general special of the name, else the owner's own (never another owner's of the name)."""
        general = self.specials.get(lookup_key(name))
        if general is not None:
            filled: Special = _filled(general, description)
            return filled
        key = (self.own_type_of(owner), lookup_key(name))
        own: Special = self._own(Special, self.own_specials, key, name, description, owner, "special", True)
        return own

    def _own(
        self,
        model: type[Model],
        cache: dict[Any, Any],
        key: Any,
        name: str,
        description: str,
        owner: str,
        noun: str,
        his: bool = False,
        made: dict[str, Any] | None = None,
    ) -> Any:
        """The cached entry of the key, its description filled in when it has none, or made the owner's wording when
        it is `his` alone (a rule of his own, a skill only his group holds); created as the owner's when the book
        lacks it (a skill is the book's of its name: his group holds it), with `made`'s fields."""
        row = cache.get(key)
        if row is None:
            kind = self.own_type_of(owner)
            typed = {} if model is Skill else {"type": kind}  # a skill's group holds it (special_skills)
            fields = {**typed, **(made or {})}
            row = model._default_manager.create(name=name, description=description, campaign=None, **fields)
            cache[key] = row
            self.warnings.append(f"  Created {noun} '{name}' ({kind}) for '{owner}'")
            return row
        if his and description and row.description != description:
            row.description = description
            row.save(update_fields=["description"])
            return row
        return _filled(row, description)


def _lore(item: Any, entry_lore: str) -> str:
    """The lore a spell line is read in: its own `lore`, for an entry whose spells come from several (Slave Master
    Haggard's Necromancy and Rituals of Hashut, which share spell names with other lores), else the entry's."""
    own = item.get("lore") if isinstance(item, dict) else None
    return str(own or entry_lore)


def _filled(row: Any, description: str) -> Any:
    """The row, its description filled in from the owner's when it has none."""
    if description and not row.description:
        row.description = description
        row.save(update_fields=["description"])
    return row
