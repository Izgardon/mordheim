"""The catalogue seeders on the committed data (pass 5; BUG-17, BUG-51, BUG-54, CAT-TEST-12, -13).

`seed_all` runs `seed_settings`, `seed_warband_types`, `seed_races`, `seed_items`, `seed_skills`, `seed_spells_and_special`,
`seed_bestiary`, `seed_dramatis_personae`, `seed_warband_templates`, then `seed_hired_swords`, each upserting the book by name (and type) in its
own transaction, and `seed_catalogue_if_empty` runs it on a wiped production database. It works on an empty database and again later, also once a campaign holds
an entry of a book entry's name and type (a custom override, a house-rule clone, and every version PR C's
copy-on-write makes): the seeders read and write the book only (BUG-17). Small, file-driven seeder cases are in
`test_catalogue_characterisation_seeders.py`.
"""

import re
from collections import Counter
from contextlib import redirect_stdout
from io import StringIO

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext
from rest_framework.test import APIClient

from apps.bestiary.models import BestiaryEntry
from apps.campaigns.models import Campaign, CampaignHouseRule, CampaignType
from apps.core.seeding import STAT_FIELDS
from apps.hirelings.fees import make_fee
from apps.hirelings.models import DramatisPersona, HiredSword, HiredSwordItem, HiredSwordSkill
from apps.items.materials import copy_name
from apps.items.models import Item, ItemAvailability, ItemRule
from apps.items.services import sync_half_price_armour_for_campaign
from apps.races.models import Race
from apps.skills.models import Skill, SkillGroup
from apps.special.models import Special
from apps.spells.models import Spell
from apps.warband_templates.models import (
    TemplateFighter,
    TemplateList,
    TemplateListItem,
    TemplateRule,
    TemplateUpgrade,
    WarbandTemplate,
    WarbandTemplateType,
)
from apps.warbands.models import WarbandGroup, WarbandType

BOOK_MODELS = (
    Race,
    Item,
    ItemRule,
    Skill,
    SkillGroup,
    Spell,
    Special,
    BestiaryEntry,
    HiredSword,
    DramatisPersona,
    WarbandTemplate,
)
TEMPLATE_ROWS = (WarbandTemplateType, TemplateFighter, TemplateList, TemplateListItem, TemplateRule, TemplateUpgrade)


def seed_all() -> str:
    """Run seed_all and return everything it and its seeders printed (they write to sys.stdout)."""
    output = StringIO()
    with redirect_stdout(output):
        call_command("seed_all")
    return output.getvalue()


def counts() -> dict[str, int]:
    return {model.__name__: model.objects.count() for model in BOOK_MODELS}


class SeedAllTests(TestCase):
    """`seed_all` once on an empty database (class data); each test may seed again inside its own transaction."""

    output: str
    seeded: dict[str, int]

    @classmethod
    def setUpTestData(cls) -> None:
        cls.output = seed_all()
        cls.seeded = counts()
        # Fresh tables have no statistics, and once Postgres planned a test's join over the seeded bestiary as a
        # loop that ran for half an hour (29 Dec 2026, a parallel run and CI alike): read them before any test does
        with connection.cursor() as cursor:
            cursor.execute("ANALYZE")

    def unresolved(self, output: str) -> list[str]:
        return sorted(line.strip() for line in output.splitlines() if "not found for" in line)

    def test_an_empty_database_gets_the_whole_book_and_nothing_else(self):
        # CAT-TEST-12 (first half): the run gunicorn's seed_catalogue_if_empty starts on a wiped database
        self.assertIn("All seed commands completed successfully!", self.output)
        self.assertEqual(
            self.seeded,
            {
                "Race": 51,  # 27, the templates' Undead, Other Beastmen, two Bull Centaur maximums, the Kroxigor, the Halflings' Ogre, the Grail Knight, the Druchii's Elf, the Wolfman, the Ogre Hunting Party's Ogre, the Gnoblar, the Snotling, the Necrarch Vampire, the Dryad, the Treekin, the Night Haint's Wraith and Spirit, the Fimir, the Brood of Ghurash's Troll and the Khemri Necromancer's Skeleton
                # five fewer than before: Gromril Weapon, Ithilmar Weapon, Obsidian Weapon, Silver Weapons and
                # the Dark Elf Blade are weapon materials now, not items (19 and 20 Nov 2026), so seed_items
                # skips them
                "Item": 572,  # the import's 445 (its 14 animals are beasts'; the PDFs' stubs among them, Athel Loren's ten and the Sealed City's thirteen) + one Animal item per beast; the Bearcloak, the Masters of Horror Repeater Pistol, the Mutiny in Marienburg Lamp of the Djinn and the Altdorf Quarterstaff merged into ours and the Athel Loren Poison Wind Globe and the Druchii Sea Dragon Cloak separated from ours (William, 12 Nov 2026); the Marienburg bestiary's owl and falcon and its seventeen Men and Monsters creatures bring 19 Animal items more; Sartosa's Stegadon Gun is one more of the import's and its Trained Monkey one more Animal item, while Refined Powder only renames Powder Monkey; the Cardinal of Contagion's Pox Staff is one more, with no price row, so nobody buys it (William, 13 Nov 2026); ten Mutiny in Marienburg stubs that duplicate an item of ours are merged away, their prices carried onto it, and the Border Town Burning bear and Marienburg's wild dogs join ours, two Animal items fewer (William, 15 Nov 2026); Marienburg's boar mount is our War Boar, one Animal item fewer (William, 16 Nov 2026); the Karak Azgal Map is one more (William, 21 Nov 2026); Athel Loren's seven shop items are left out again, since none has rules (William, 21 Nov 2026: "if not rules then dont import"); Relics of the Crusades brings 21 items more and its Arabian Steed one more Animal item (William, 21 Nov 2026); the Marienburg Annual's ten beasts (eight daemons, the Great Eagle and the Great Stag) bring 10 Animal items more and its Howdah one more (23 Nov 2026); Club, Mace or Hammer is split into a Club, a Mace and a Hammer, two more (William, 26 Nov 2026); the Ninja Gnoblar's Bo is one more, with no price row, and the Ostermark Roadwardens' Perpetual Torch and the Kislev Ranger's Hunter's Cloak one more each, and Sartosa's Banner - Jolly Roger our Jolly Roger, one fewer (William, 27 Nov 2026); Marienburg's Cathayan Firesticks/Firepots is our Cathayan Candles, one fewer (William, 11 Dec 2026)
                "ItemRule": 54,  # the import's shared rules, the Metal Mongers' Experimental Technology, the Watchmen's Map and Sartosa's Pirate Banner among them
                "Skill": 604,  # Mutiny in Marienburg's priests' 19 marks and the Annual's wizards' 16 attributes and Pacification (William, 8 Dec 2026) + the import's 533 (one per name, the Battle Monks of Cathay's four Border Town Burning skills (the items audit, 7 Dec 2026), the Pirates of the Cathayan Sea's Art of the Silent Death our Art of Silent Death (William, 8 Dec 2026), the Marienburg Annual's nine (eight new Strength and Combat skills and Resilience (Annual)), Relics of the Crusades' ten Holy skills and its Smith (Academic), Athel Loren's 14 and Mutiny in Marienburg's ten generic skills among them) + the 42 hired swords' own skills the book lacks (the Runesmith's Rune Use and Durable are his rules, William, 21 Nov 2026), 20 of them broheim's hireling sections'; Blending into the Sands, No Pain, Numb, Fear, Rotten Body (Mousillon) and Savage Fury (Albion Barbarians) merged into ours (William, 12 Nov 2026); the two Wood Elf Seekers are one (the skills audit, 27 Nov 2026); the Prospector's Loner and Prospector are his rules (William, 27 Nov 2026); the Dark Elves' Powerful Build is its own (William, 27 Nov 2026); the Night Goblins' Infiltrate is Infiltration, and the Dwarf Pathfinder's Pathfinder and the Human Scout's Sit in Wait the Infiltration they start with (William, 27 Nov 2026); the Kislev Ranger's Seeker is our one Seeker (William, 27 Nov 2026); the Forest Goblins' Animosity is a warband rule (William, 27 Nov 2026)
                "SkillGroup": 156,  # the priests' ten Marks and the wizards' eight Attributes (William, 8 Dec 2026), the Tilean Thespian Troupe's own (8 Dec 2026) + the import's 108 (Pirates (TBMF) folded into Pirates, and the Forest Goblins' two lists gone with their Animosity, 27 Nov 2026) (Athel Loren's three, Relics of the Crusades' Holy) + a group of his own for each of 25 hired swords, 9 of them broheim's hireling sections'
                # the Mousillon Priest of Morr's Rituals of Morr are his lore (William, 27 Nov 2026), so his four that
                # share a name with the Funerary Rites, worded otherwise, are made in it rather than linking those: 4 more
                "Spell": 532,  # 336 (the PDFs' lores, the Mazzalupo's Commands, the Blessings of the Mare and Khemri's four elemental lores among them) + the Dark Mage's six (BUG-54) + 20 of broheim's hirelings' own (the Rituals of Morr, the Spells of Wrath, the Spells of the Lake, Chain Lightning and Grey Seer Neekit's) + the Nehekhara Tomb Guards' six, the Mortuary Cult scrolls as their own page prints them (William, 13 Nov 2026: two lores); Relics of the Crusades' six, the Runesmith's six Runes and the Alchemist's six Potion Recipes (William, 21 Nov 2026); the Marienburg Annual's eight College lores, 48 spells, and Slave Master Haggard's Combustion (23 Nov 2026); Mutiny in Marienburg's seven prayer lists of its own, 42 prayers (26 Nov 2026; its Taal list is ours); the Dwarf Rangers' six minor runes and Mutiny in Marienburg's six Rituals of Dhar (27 Nov 2026)
                # special.json's 24, 3 injury specials, the 57 shared (Fear, No Pain, May Not Run, the mutations of
                # every family, Shornaal's six among them, and the random table's: its Beaked, Fangs and Burning Body
                # are Tchar's and Arkhar's), the templates' 418 (the three Night Goblin and Orc Trolls' one
                # Regeneration (Troll); the Undead's and the Restless Dead's No Pain and May not run shared; the
                # Fighting Ape's Agile (Fighting Ape)) and the hired swords' and personae's own 298 (next step 12;
                # Sigmund's and Veskit's No Pain; each owner's own, none another's of its name: 43 more than when
                # Johann the Knife and Penthesilea held Bertha's Hiring Fee), less the 8 copies of Large Target,
                # Daemonic Flesh, Perfect Killer, Pawnbroker and Hate Orcs and Goblins, shared now (William, 6 Nov);
                # Large Target is Large, which moved from special.json to the shared (William, 6 Nov: "yes same rule");
                # the second PDF batch's five templates add 46 of their own, the third's five 54,
                # the fifth's five 43, the sixth's eight 83, the seventh's seven 52 and the Mousillon batch's six 28 (7 of them the Blood Dragons' bloodline upgrades, less the Killing Blow their Wight holds too) the ninth's four 59 (8 of them the Lothern Sea Patrol's Honours) and the tenth's four 38 (6 of them the Nosferatu's Necrolore upgrades) and the Sealed City's five 35 (3 of them the Silent Brotherhood's modus operandi) and the Khemri batch's seven 36 and Karak Azgal's eight 78 (21 of them the Dwarf Slayers' and the Strigoi's upgrades)
                # Border Town Burning's Beasts of the East add 31 of their own to special.json (William, 7 Nov 2026)
                # Frenzy, Hate High Elves, Hate Bandits and Outlaws and Hate Spellcasters shared (William, 7 Nov 2026):
                # 4 more, less the Bloodletter's Frenzy, the templates' 6 and the hired swords' and personae's 4; a
                # pointer rule takes the rule it points to (William, 7 Nov 2026), so the Cave Squig holds the Goblin
                # Warriors' Not Orcs and the Pit Fighters' Pit Fighter its skill's one row: 2 fewer; a rule that only
                # named a skill is the skill he starts with (William, 7 Nov 2026: "yes please do that"): the
                # templates' 21, the hired swords' 9 and Maximilian's Strongman fewer; the Corsairs' three Specialist
                # hired swords bring 3 of their own (their Witch Elf's Frenzy is the shared one); a rule that says
                # more than the skill keeps its text (William, 11 Nov 2026): the Ogre Hunter's Sabre Trainer and the
                # Watchmen Sergeant's Falconer are 2 more; the Sartosa Orc Pirates and Savage Orcs are two
                # variants of the Orc Mob (William, 11 Nov 2026), so their pages bring no template of their own
                # the Athel Loren batch's four templates add 41 of their own (9 the Dwarf Troll Slayers' runic tattoos);
                # the two warbands read from their mordheimer pages add 18 (Mazzalupo 10, the Order of the Mare 8)
                # the Savage Orcs (Athel Loren) Savage is the shared Frenzy (William, 12 Nov 2026): one row fewer
                # the Mutiny in Marienburg main document adds 128: 40 for the Marienburg animals' rules, 47 for
                # the seventeen creatures of Men and Monsters and 41 for the Specialists and Dramatis Personae
                # broheim's own hired sword and dramatis persona sections add 248 of their own (35 hired swords
                # and 26 personae; their Fear, Immune to Psychology, Immune to Poison, No Pain, May Not Run,
                # Frenzy, Cloven Hoofs, Large and Perfect Killer are the shared ones), less 6 for Loner, now one
                # shared Trait with five rules kept apart (William, 12 Nov 2026)
                # the Sealed City's Stygian Mutation chart adds 14 shared mutations of its own (12 Nov 2026)
                # Hardened is one shared Trait with two rules kept apart (William, 13 Nov 2026): the four hired
                # swords' own and the Dark Elf Corsairs Captain's are 5 fewer, the shared row 1 more
                # the Cardinal of Contagion's own rules (William, 13 Nov 2026) are 3 more, the Pox Staff's being
                # the item's now
                # a rule a page's fighters word differently now reads for every one of them (GENERAL_RULE_WORDINGS):
                # 3 fewer, the Forest Goblins' Red Toof Goblin's Animosity and the Tomb Guardians' Skeleton Warrior's
                # and Tomb Guardian's Undead, each named apart over a change of subject, folded back into one row
                # the three Arabian tribes are one template with a variant each (13 Nov 2026): 4 rows fewer
                # the Runesmith's Rune Use and Durable are his rules, not special skills (21 Nov 2026): 2 more
                # the Alchemist's Potion Recipes rule is a lore now (21 Nov 2026): 1 fewer
                # the Marienburg Annual's ten beasts add 26 of their own to special.json (23 Nov 2026): the daemons'
                # rules as the Annual words them, and each beast's own
                # the Marienburg Annual's eight hired swords' own rules (23 Nov 2026): 32 more, and its five
                # dramatis personae's 26
                # one Animal rule (William, 25 Nov 2026): the templates' 39 copies of Animal and Animals link the
                # shared special, and Mutiny in Marienburg's "Animal (Mutiny in Marienburg)" is its alias: 41 fewer
                # a rule of a general or shared special's name that says more stays its owner's (William, 27 Nov
                # 2026, of the Grandmother's Wizard): six hired swords' and three personae's Wizard, Oxyotl's Scaly
                # Skin and the Headless Horseman's Immune to Psychology, 11 more; five personae's rule that they know
                # a whole lore is its spells (William, 27 Nov 2026: Nicodemus, Gaz Er Unga Og, Bertha, the Crow
                # Master and Neekit), 5 fewer; Nibbles' Horrible Scars is the shared Fear (William, 27 Nov 2026), 1 fewer;
                # a caster rule that says only that he starts with one at random is ours (William, 27 Nov 2026): the
                # Fallen Sister's Wizard, the Warrior Priest's and the Wolf Priest's Prayers and the White Lady's
                # Spells of the Lake, 4 fewer; the templates' 19 caster rules that say more are their own, and the 12
                # named otherwise that say only what ours does are ours, 7 more; the Grave Robber (Mousillon)'s Trap
                # Expert is the skill he starts with (the skills audit, 27 Nov 2026), 1 fewer; nine rules of a skill's
                # name and effect are the skill he starts with (William, 27 Nov 2026), 9 fewer; the Ogre Hunter's
                # Sabre Trainer and the Watchmen Sergeant's Falconer are the skill alone (William, 27 Nov 2026), 2 fewer;
                # the Prospector's Dwarf Skills rule keeps the Dwarves skills for a Dwarf (William, 27 Nov 2026), 1 more;
                # his Prospector is his rule, not a skill (William, 27 Nov 2026), 1 more; the rules named Seeker are
                # the one Seeker skill he starts with (William, 27 Nov 2026), 4 fewer; the Dwarf Rangers' Runesmith's
                # The Jealousy of Runes (William, 27 Nov 2026), 1 more
                # and the Kislev Ranger's Hunter's Cloak is an item of its own (the items audit, 27 Nov 2026), 1 fewer;
                # each characteristic an injury lowers gives its injury as a special (William, 1 Dec 2026), 8 more;
                # the Plague Cart's and the Slaaneshi Devout's later profiles as rules of their own (the lists audit,
                # 7 Dec 2026), 2 more; Mutiny in Marienburg's priests' 19 rules of their own and the Annual's
                # wizards' 9, and the Miracle Worker and Battle Wizard they share (William, 8 Dec 2026), 30 more;
                # Mutiny in Marienburg's personae against their pages (9 Dec 2026): Ark'il'hes' 14 rules of his own,
                # the South Dock Strangler's 3, Sam Warble's 6 more less his Stealthy (the skill), Trancas's Lasso
                # for his Pick Locks (the skill) and Oxyotl's Immune to Psychology kept his own, 23 more
                "Special": 2057,
                # 14 mounts, 10 pets (the Sorcerous Society's four familiars), 39 creatures (17 from MiM, 28 Border
                # Town Burning's Beasts of the East)
                # 15 mounts (the Sealed City's Beast of Burden the newest), 12 pets (the Sorcerous Society's four
                # familiars, Marienburg's owl and falcon), 57
                # creatures (16 Marienburg's shop animals, 17 its Men and Monsters, 27 Border Town Burning's
                # Beasts of the East, Sartosa's Trained Monkey); its bear and Marienburg's wild dogs joined ours
                # (William, 15 Nov 2026) and Marienburg's boar mount our War Boar (William, 16 Nov 2026)
                # Relics of the Crusades' Arabian Steed is one mount more (William, 21 Nov 2026)
                # the Marienburg Annual's eight daemons we lacked (three beast daemons are mounts) and the Horn of the
                # Wild Hunt's Great Eagle and Great Stag (23 Nov 2026)
                # the PDF warbands' Pegasus, Wolf Rat Mount, Pigback Mount and Wild Mountain Goat, four mounts more
                # (the items audit, 27 Nov 2026)
                "BestiaryEntry": 97,
                # the Dark Elf Corsairs' three Specialists (their Assassin is our Dark Elf Assassin), Mutiny in
                # Marienburg's eleven Specialists (its three Dramatis Personae are personae since 9 Dec 2026), and
                # broheim's hired sword section's 35 (Karak Azgal 6, Mousillon 6, Khemri 3, the Sealed City 6,
                # Sartosa 6, the fan-made trees 8)
                # the Cardinal of Contagion, whose stats William confirmed (13 Nov 2026), makes the fan-made trees 9
                # the Marienburg Annual's three and its five Workin' Boyz (William, 23 Nov 2026)
                # Mutiny in Marienburg's eleven Miracle Workers and the Annual's eight battle wizards (8 Dec 2026)
                "HiredSword": 149,
                # mordheimer's 30 and our own 36 (apps/hirelings/data/dramatis-personae.json: Karak Azgal 5,
                # Sartosa 5, Albion 2, Khemri 1, the fan-made trees 13, the Marienburg Annual 5, Mutiny in Marienburg
                # 5: its three, moved from the hired swords, and the South Dock Strangler and Ark'il'hes, 9 Dec 2026),
                # through the catalogue import
                "DramatisPersona": 66,
                "WarbandTemplate": 149,  # mordheimer's New Warband Format pages (Tileans (old) left out), the PDFs' (the first seven grade 3 warbands and Athel Loren's four among them) and the two web pages'; the Arabian Tribes serve all three tribes
            },
        )
        for model in BOOK_MODELS:
            if hasattr(model, "campaign"):
                with self.subTest(model=model.__name__):
                    self.assertFalse(model.objects.filter(campaign__isnull=False).exists())
            if hasattr(model, "campaign_type"):  # grading phase 1: skills and hired swords get the import's settings
                with self.subTest(model=model.__name__, column="campaign_type"):
                    ungraded = model._default_manager.filter(**{"campaign_type__isnull": True})
                    if model in (HiredSword, DramatisPersona, Item, WarbandTemplate):  # each has its setting
                        self.assertFalse(ungraded.exists())
                    elif model is Skill:  # a hired sword's seeding makes his own in his setting, as his group
                        self.assertFalse(ungraded.exists())
                    elif model is Special:  # Mutiny in Marienburg's families' ones the random table lacks, and the
                        # Beasts of the East's own (Border Town Burning)
                        graded = Special.objects.filter(campaign_type__isnull=False)
                        slugs = Counter(graded.values_list("campaign_type__slug", flat=True))
                        # the Bloodletter's Frenzy is the shared one now (William, 7 Nov 2026)
                        # and the Sealed City's 14 Stygian mutations (12 Nov 2026)
                        # and Sartosa's Trained Monkey's four (12 Nov 2026)
                        # and the Marienburg Annual's beasts' 26 (23 Nov 2026)
                        # and the priests' Miracle Worker and the wizards' Battle Wizard (8 Dec 2026)
                        self.assertEqual(
                            slugs,
                            {
                                "mutiny-in-marienburg": 11,
                                "border-town-burning": 30,
                                "sealed-city": 14,
                                "sartosa": 4,
                                "marienburg-annual": 27,
                            },
                        )
                    elif model is SkillGroup:  # each the setting of the warbands that learn from it, the lowest
                        # graded (William, 27 Nov 2026), a hired sword's his: only those open to everyone have none
                        groups = SkillGroup.objects.filter(campaign_type__isnull=True)
                        self.assertFalse(groups.filter(for_everyone=False).exists())
                        mine = groups.filter(name__startswith="Hired Sword - ", archived_at__isnull=True)
                        self.assertFalse(mine.exists())
                    elif model in (Race, Spell):  # what the Khemri 3, Grade 3 and Athel Loren
                        # warbands brought: the Khemri races and lores, the Grade 3 lores and groups, and the
                        # three Athel Loren skill groups, and Relics of the Crusades' six spells and the
                        # Runesmith's Runes and the Alchemist's Potion Recipes, each its hired sword's setting
                        # (21 Nov 2026), and the Marienburg Annual's College lores (23 Nov 2026); and Mutiny in
                        # Marienburg's prayer lists (26 Nov 2026)
                        rows = model._default_manager.filter(**{"campaign_type__isnull": False})
                        if model is Spell:
                            rows = rows.exclude(**{"campaign_type__slug": "mutiny-in-marienburg"})
                        rest = rows.exclude(
                            **{
                                "campaign_type__slug__in": (
                                    "khemri-3",
                                    "grade-3",
                                    "athel-loren",
                                    "relics-of-the-crusades",
                                    "nemesis-crown",
                                    "mousillon",
                                    "marienburg-annual",
                                )
                            }
                        )
                        self.assertFalse(rest.exists())
                    else:  # the rest count as Mordheim's until they get theirs
                        self.assertFalse(model._default_manager.filter(**{"campaign_type__isnull": False}).exists())
        # grading phase 1: the settings, and the warband types and groups, from the catalogue import
        # 20 since Albion joined them (17 Nov 2026): nothing of its content is graded yet, so its row is stated in
        # catalogue_import/grading.py, which is what lets its exploration chart seed
        self.assertEqual(CampaignType.objects.count(), 21)
        mordheim = CampaignType.objects.filter(slug__startswith="mordheim").order_by("sort_order")
        names = list(mordheim.values_list("name", flat=True))  # the review (5 Nov 2026: D4): 1a was "Mordheim"
        self.assertEqual(names, ["Mordheim 1a", "Mordheim 1b", "Mordheim 1c", "Mordheim 2a"])
        # William, 11 Nov 2026: Khemri splits by grade too, so its eight grade 3 warbands and everything they
        # bring stay out of a campaign that ticks only its 1b half
        khemri = CampaignType.objects.filter(slug__startswith="khemri").order_by("sort_order")
        self.assertEqual(list(khemri.values_list("name", "grade")), [("Khemri 1b", "1b"), ("Khemri 3", "3")])
        khemri_3 = {
            model.__name__: model.objects.filter(campaign_type__slug="khemri-3").count()
            for model in (
                WarbandType,
                WarbandTemplate,
                Item,
                Skill,
                SkillGroup,
                Race,
                Spell,
                HiredSword,
                DramatisPersona,
            )  # fmt: skip
        }
        # the PDF batch's seven and the Nehekhara Tomb Guards, their seven weapons (the Ankus, Cutlass, Great
        # Scimitar and Serpent Whip, and the Scimitar, Scythe (Khemri) and Bagh Nakh the Khemri equipment page
        # brought on 11 Nov 2026), their skills and the six warband groups plus the Cursed Dwarf Slayer Skills, the
        # Skeleton race and the six Hobgoblin Magic spells and the twenty-four of Khemri's own four elemental lores
        # (Ice, Fire, Wind and Earth Magic, read 12 Nov 2026); Khemri's own four hired swords and Abdul Alhazred are
        # 1b's, as are its Lamp of the Djinn, Monkey's Paw, Tufenk, Katar and Magic Carpet; the Cutlass and Scimitar
        # moved down to their earliest adopters (the Orc Pirate's Sartosa, Khar-mel's 1b: William, 27 Nov 2026)
        self.assertEqual(
            khemri_3,
            {
                "WarbandType": 8,
                "WarbandTemplate": 8,
                "Item": 5,
                "Skill": 23,  # the Arabyan Nomads' Blending into the Sands is our Sand Worm (William, 12 Nov 2026); Magic
                # Resistant is Karak Azgal's, the Adventurers learning it too (the skills audit, 27 Nov 2026)
                "SkillGroup": 7,
                "Race": 1,
                "Spell": 36,  # the Nehekhara Tomb Guards' printing of the Mortuary Cult scrolls (13 Nov 2026)
                "HiredSword": 0,
                "DramatisPersona": 0,
            },
        )
        # 161 until the Albion Commandos went: a phantom type the importer made from "Caber (Albion Commandos
        # only)" in the Marienburg weapons list, whose restriction is the Caber's note now (William, 12 Nov 2026)
        self.assertEqual(WarbandType.objects.filter(campaign__isnull=True).count(), 160)
        # the review (5 Nov 2026: D1): Broheim's typo and its capital "Of" and "The" are put right, the slug kept
        book_types = WarbandType.objects.filter(campaign__isnull=True)
        self.assertEqual(book_types.get(slug="arabyan-theives").name, "Arabyan Thieves")
        self.assertEqual(book_types.get(slug="sons-of-hashut").name, "Sons of Hashut")
        self.assertFalse(book_types.filter(name__regex=r" (Of|The|From) ").exists())
        self.assertEqual(WarbandGroup.objects.count(), 20)

    def test_a_second_run_changes_no_book_row_but_rewrites_every_availability(self):
        items = set(Item.objects.values_list("id", "name", "type"))
        availabilities = set(ItemAvailability.objects.values_list("id", flat=True))

        output = seed_all()

        self.assertIn("All seed commands completed successfully!", output)
        self.assertEqual(re.findall(r"(?i)created:? ([1-9]\d*|skill|special|spell)", output), [])  # nothing new
        self.assertEqual(counts(), self.seeded)
        self.assertEqual(set(Item.objects.values_list("id", "name", "type")), items)
        # every availability is deleted and written again under a new id (CAT-BUG-08's id churn)
        self.assertEqual(set(ItemAvailability.objects.values_list("id", flat=True)) & availabilities, set())

    def test_the_warband_templates_come_in_whole(self):
        # the templates plan, phase 1b: mordheimer's 50 pages with their fighters, lists, rules and upgrades
        self.assertIn("Warband templates import complete. Templates: 149, archived", self.output)
        counts = {model.__name__: model.objects.count() for model in TEMPLATE_ROWS}
        self.assertEqual(
            counts,
            {
                # the snapshot's 57 types, the PDFs' one each; the Orc Mob serves three, the Norse Explorers
                # template serves both its types since 12 Nov 2026 (the BTB one has no PDF page of its own), and
                # the Arabian Tribes serve the three tribes, a variant each (13 Nov 2026)
                "WarbandTemplateType": 160,
                # the Arabian Tribes hold the three tribes' five fighters once (13 Nov 2026): 10 rows fewer
                "TemplateFighter": 978,  # the Orc Mob holds its two variants' five fighters of their own
                # mordheimer's 113, the Pit Fighters' four for their three, 6 special and the PDFs' (the Halfling Cook's his
                # own), less Clan Pestilens (Lustria)'s special equipment, whose one line sold the Plague Censer its Hero
                # list sells (William, 1 Dec 2026: "Just do the one from the list")
                "TemplateList": 366,
                # with the Kurgan's two bow lines and the Hung's warhorse (phase 3); the 27 lines that sold an
                # item a weapon material replaced name the material instead (20 Nov 2026), the Druchii's as
                # darksteel and the Dark Elves' as the Dark Elf Blade; a list that sold Club, Mace or Hammer twice (as a
                # Mace and a Hammer) sells the one item chosen for it once, 54 lines fewer (William, 26 Nov 2026)
                "TemplateListItem": 3992,
                "TemplateRule": 514,  # the two Forest Goblin warbands' Losing Animosity (27 Nov 2026); 150, the Pit Fighters' style notes, 4 upgrade groups' texts, Poisoned Weapons, the PDFs'
                # 24, less Poisoned Weapons, a warband rule (phase 3), and the tailored lists of the shared mutations: the
                # Cult's other 6, the Court's 3, the Beastmen's 15, the Marauders' 15 and 6 Blessings, Clan Moulder's 9 (Twistkin),
                # the Fen Guard's 7 (Variations), the Lords of the Marsh's 15, the Shallows Beasts' 9, the Underworld
                # Alliance's 8 and the Blood Dragon Vampire's 7 bloodline abilities and the Nosferatu's 6 Necrolore abilities
                "TemplateUpgrade": 179,  # the Dwarf Troll Slayers' nine runic tattoos
            },
        )
        mercenaries = WarbandTemplate.objects.get(slug="mercenaries")
        presets = dict(mercenaries.type_links.values_list("warband_type__slug", "variant"))
        self.assertEqual(presets, {"reiklanders": "reikland", "middenheimers": "middenheim", "marienburgers": "marienburg", "ostermarkers": ""})  # fmt: skip
        swivel = TemplateListItem.objects.get(equipment_list__template__slug="pirates", item__name="Swivel Gun")
        self.assertEqual((swivel.cost, swivel.warband_max), (65, 1))
        # the review (5 Nov 2026: W11): the Wolfcloak is Middenheim's line, not every Mercenary city's
        wolfcloak = TemplateListItem.objects.get(equipment_list__template__slug="mercenaries", item__name="Wolfcloak")
        self.assertEqual(wolfcloak.variant, "middenheim")
        # the review (5 Nov 2026: L8): a link in a rule keeps its words, never its URL ("see Beastmen Raiders")
        for model in (Special, TemplateRule):
            with self.subTest(model=model.__name__):
                self.assertFalse(model.objects.filter(description__contains="https://").exists())
        self.assertTrue(Special.objects.filter(description__contains="(see Beastmen Raiders)").exists())  # a Mark's
        owners = Special.objects.filter(template_fighter_links__isnull=False).values_list("owner_kind", flat=True)
        self.assertEqual(set(owners), {"warband", "general"})  # the templates' own; our Large, Wizard, Priest, shared

    def test_every_owner_links_the_one_shared_special_and_the_rules_kept_apart_stay_theirs(self):
        # William, 5 Nov 2026 (special/shared.py): one Fear, Stupidity, Immune to Psychology and Immune to Poison, and
        # one of each mutation, linked by the templates' fighters and upgrades, the hired swords, personae and beasts
        book = Special.objects.filter(campaign__isnull=True)
        self.assertFalse(book.filter(name__in=("Cause Fear", "Causes Fear", "Fearsome", "Stupid")).exists())
        names = ("Fear", "Stupidity", "Immune to Psychology", "Immune to Poison", "Hideous", "Cloud of Flies")
        links = {
            row.name: (
                row.template_fighter_links.count(),
                row.template_upgrades.count(),
                row.hired_sword_specials.count(),
                row.dramatis_persona_specials.count(),
                row.bestiary_entry_specials.count(),
            )
            for row in book.filter(name__in=names)
        }
        self.assertEqual(
            links,
            {
                "Fear": (
                    114,
                    0,
                    13,
                    13,
                    37,
                ),  # fighters, upgrades, hired swords, dramatis personae (Nibbles' Horrible Scars, the South Dock Strangler, Ark'il'hes), beasts (13 of the East, 12 Marienburg's, 9 the Annual's)
                "Stupidity": (11, 0, 0, 0, 4),  # Marienburg's Troll and Chaos Troll
                "Immune to Psychology": (
                    66,
                    0,
                    4,
                    7,
                    1,
                ),  # Marienburg's Cultists of Chaos, the Annual's two Chaos swords and the South Dock Strangler; the Headless Horseman's, Oxyotl's and Ark'il'hes' their own
                "Immune to Poison": (63, 0, 4, 6, 8),  # Ark'il'hes among the personae
                "Hideous": (
                    0,
                    7,
                    0,
                    0,
                    0,
                ),  # the Cult's, Blessings, Beastmen's, Marauders' (40 gc), Twistkin's (20), Fimir's, Stromfels'
                "Cloud of Flies": (
                    2,
                    4,
                    0,
                    0,
                    2,
                ),  # the Plague Bearer's and the Nurgling's, the Carnival's, Marauders', Fen Guard's and Underworld Alliance's, the Plaguebearer of the East's and the Annual's Nurgling
            },
        )
        hideous = TemplateUpgrade.objects.filter(special__name="Hideous").values_list("cost", flat=True)
        self.assertEqual(set(hideous), {40, 20})
        # the review (5 Nov 2026): a Carnival Tainted One read "The mutant causes fear." too
        self.assertEqual(book.get(name="Hideous").description, "The model causes fear.")
        apart = book.filter(name__regex=r"^(Fear|Stupidity|Immune to (Psychology|Poison)) \(")
        kept = dict(apart.values_list("name", "owner_kind"))
        self.assertEqual(
            kept,
            {
                "Fear (Maximilian)": "dramatis_persona",
                "Stupidity (Rat Ogre)": "warband",  # the Skaven's and Clan Pestilens' one row
                "Stupidity (Clan Moulder Rat Ogre)": "warband",  # unless a Clan Moulder Hero is within 6"
                "Stupidity (Cold One Beasthounds)": "warband",
                "Stupidity (Black sheep)": "warband",  # unless a Mazzalupo Sheepherder is within 6"
                "Immune to Psychology (Plague Bearers)": "warband",
                "Immune to Psychology (Nurglings)": "warband",  # their own text (the review, 5 Nov 2026: W6)
                "Immune to Psychology (Plague Cart)": "warband",
                "Immune to Psychology (Belandysh)": "dramatis_persona",
                "Immune to Psychology (Ippan Shu)": "dramatis_persona",
                "Immune to Psychology (The Headless Horseman)": "dramatis_persona",  # still rolls on Whoa Boy!
                # both pass every Leadership test, Ark'il'hes his warband's Rout tests too (9 Dec 2026)
                "Immune to Psychology (Oxyotl)": "dramatis_persona",
                "Immune to Psychology (Ark'il'hes)": "dramatis_persona",
                "Immune to Psychology (Nightmare)": "beast",  # a mount's book rule only beasts hold (7 Nov 2026)
                # the daemons', plants' and Terracotta Soldier's of the East: every Leadership-based test passed
                "Immune to Psychology (Beasts of the East)": "beast",
                # the Madbrain passes any Leadership test he takes (Sartosa)
                "Immune to Psychology (Madbrains)": "warband",
                "Immune to Poison (Plague Bearers)": "warband",
                "Immune to Poison (Nurglings)": "warband",
            },
        )
        nurglings = TemplateFighter.objects.get(template__slug="carnival-of-chaos", name="Nurgling")
        texts = nurglings.special_links.filter(special__name__endswith="(Nurglings)").values_list("special__description", flat=True)  # fmt: skip
        self.assertEqual([text.split(" are ")[0] for text in texts], ["Nurglings", "Nurglings"])
        rat_ogres = book.get(name="Stupidity (Rat Ogre)").template_fighter_links.values_list("fighter__template__slug", flat=True)  # fmt: skip
        self.assertEqual(sorted(rat_ogres), ["skaven", "skaven-of-clan-mors", "skaven-of-clan-pestilens", "skaven-of-clan-pristekk"])  # fmt: skip

    def test_frenzy_and_hatred_are_shared_and_a_rule_that_changes_them_stays_its_owners(self):
        # William, 7 Nov 2026: "yes" (Frenzy and Hatred shared as Fear is): one short line each, linking the Rules
        # page's part on it; a Hatred row per target several owners share
        book = Special.objects.filter(campaign__isnull=True, archived_at__isnull=True)
        names = ("Frenzy", "Hate Orcs and Goblins", "Hate High Elves", "Hate Bandits and Outlaws", "Hate Spellcasters")
        links = {
            row.name: (
                row.template_fighter_links.count(),
                row.hired_sword_specials.count(),
                row.dramatis_persona_specials.count(),
                row.bestiary_entry_specials.count(),
            )
            for row in book.filter(name__in=names, type="Psychology")
        }
        self.assertEqual(
            links,
            {
                # Totem Warrior, Berserker, Witch Elf, Cannibal Boy; Sigmund's Maddened; the Bloodletter
                # the Witch Elf hired sword and the Skaven Slayer take it too, and the two Savage Orc (Athel
                # Loren) fighters, whose Savage is one of Frenzy's names (William, 12 Nov 2026)
                "Frenzy": (13, 2, 1, 2),  # Marienburg's Cathayan Temple Rooster, and the Bearserker hired sword
                "Hate Orcs and Goblins": (5, 3, 0, 0),  # the Dwarf Treasure Hunter's Hates Orcs & Goblins now too
                "Hate High Elves": (0, 1, 1, 0),  # the Dark Elf Assassin's and Dijin Katal's Kindred Hatred
                "Hate Bandits and Outlaws": (2, 0, 0, 0),  # the Horned Hunters' Hang the Bandit!
                "Hate Spellcasters": (2, 0, 0, 0),  # the Witch Hunters' Burn the Witch!
            },
        )
        kept = (
            "Berserkers (Red Toof Goblin)",
            "Kindred Hatred (Strigoi Vampire)",
            "Burn the Witch",
            "Religious Fervour",
        )
        owners = dict(book.filter(name__in=kept).values_list("name", "owner_kind"))
        self.assertEqual(
            owners,
            {
                "Berserkers (Red Toof Goblin)": "warband",  # immune to animosity too
                "Kindred Hatred (Strigoi Vampire)": "warband",  # other vampires, not High Elves
                "Burn the Witch": "hired_sword",  # won't work for a band with a spellcaster
                "Religious Fervour": "dramatis_persona",  # Maximilian must always end his turn closer to the enemy
            },
        )
        pilgrim = book.get(name="Hatred", type="Warband - Bretonnian Chapel Guard")
        self.assertEqual(pilgrim.description, "The model hates every enemy model.")  # open-ended, worded short
        merged = (
            "Berserkers",
            "Maddened",
            "Kindred Hatred",
            "Hang the Bandit!",
            "Burn the Witch!",
            "Hates Orcs & Goblins",
        )
        self.assertFalse(book.filter(name__in=merged).exists())

    def test_loner_is_one_shared_special_and_a_rule_that_says_more_stays_its_owners(self):
        # William, 12 Nov 2026 ("Yes merge loners (ironic isn't it!)"): six hireling rules named Loner said the same
        # thing in six ways. One shared Trait now carries it, worded as the Kislev Ranger's, and every owner whose
        # Loner says something the shared text does not keeps his own: the Hobgoblin Scout (may never use the
        # leader's Leadership), the Wildkin and the Mountain Guide (may never lead), and the Shinobi, whose Loner is
        # only that he may never lead and never granted the immunity at all.
        book = Special.objects.filter(campaign__isnull=True, archived_at__isnull=True)
        shared = book.get(name="Loner", type="Trait")
        self.assertEqual(shared.description, "The model is immune to All Alone tests.")
        self.assertEqual(
            set(shared.hired_sword_specials.values_list("hired_sword__name", flat=True)),
            {"Kislev Ranger", "Priest of Morr", "Prospector (Karak Azgal)", "Priest of Morr (Mutiny in Marienburg)"},
        )
        self.assertEqual(
            set(shared.dramatis_persona_specials.values_list("dramatis_persona__name", flat=True)),
            {"Kromwell the Blackhearted", "Laure Croftenssen", "The Dark Jester in Mordheim"},
        )
        fighters = shared.template_fighter_links.values_list("fighter__template__name", "fighter__name")
        self.assertEqual(
            set(fighters),
            {("Dreamwalkers, Cult Of Morr", "Priest of Morr"), ("Vampire Hunters of Sylvania", "Priest of Morr")},
        )
        apart = dict(book.filter(name__istartswith="Loner (").values_list("name", "owner_kind"))
        self.assertEqual(
            apart,
            {
                "Loner (Hobgoblin Scout)": "hired_sword",  # may never use the warband leader's Leadership
                "Loner (Wildkin)": "warband",  # can never be the warband's leader
                "Loner (Mountain Guide)": "warband",  # never claims a Gnoblar, and may never lead
                "Loner (Shinobi)": "warband",  # only that he may never lead: no All Alone immunity at all
                "Loner (Body Snatcher)": "hired_sword",  # strikes first while all alone: a different rule entirely
            },
        )
        # nobody is left holding a Loner of his own under the plain name
        self.assertFalse(book.filter(name="Loner").exclude(type="Trait").exists())

    def test_hardened_is_one_shared_special_and_the_injurys_own_row_stays_the_injurys(self):
        # William, 13 Nov 2026: "Yes one shared trait just for the ones that share it clearly". Five rules named
        # Hardened said only "immune to fear", in five flavours; one shared Trait carries it now, worded as the
        # Whaler's and the Captain's. The Blackheart and the Blood Sister keep their own, because each is immune to
        # fear *and* never takes All Alone tests. The serious injury table's Hardened is a third thing: a general
        # special typed "Injury", category injury, which the shared seeding must leave alone.
        book = Special.objects.filter(campaign__isnull=True, archived_at__isnull=True)
        shared = book.get(name="Hardened", type="Trait")
        self.assertEqual((shared.description, shared.category), ("The model is immune to fear.", "aura"))
        self.assertEqual(
            set(shared.hired_sword_specials.values_list("hired_sword__name", flat=True)),
            {"Old Prospector", "Grave Warden", "Albino Stormvermin", "Whaler"},
        )
        self.assertEqual(
            set(shared.template_fighter_links.values_list("fighter__template__name", "fighter__name")),
            {("Dark Elf Corsairs", "Captain")},
        )
        self.assertEqual(shared.dramatis_persona_specials.count(), 0)
        apart = dict(book.filter(name__istartswith="Hardened (").values_list("name", "owner_kind"))
        self.assertEqual(
            apart,
            {
                "Hardened (Blackheart)": "warband",  # immune to fear and never has to take All Alone tests
                "Hardened (Blood Sister)": "warband",  # immune to fear and never tests for being all alone
            },
        )
        # the injury's row is not a copy of the shared rule: it is what a serious injury grants, and stays an injury
        injury = book.get(name="Hardened", type="Injury")
        self.assertEqual((injury.category, injury.owner_kind), ("injury", "general"))
        self.assertTrue(injury.description.startswith("The warrior survives and becomes inured"))
        self.assertEqual(set(book.filter(name="Hardened").values_list("type", flat=True)), {"Trait", "Injury"})

    def test_the_fanatics_fanatical_is_worded_for_both_fighters_who_hold_it(self):
        # William, 13 Nov 2026: "We can keep fanatical as an alternative as it has a different flavour, can make it
        # more general though if not worded well for those 2". So it stays the Fanatics' own rule beside the shared
        # Hardened; but one special is seeded per name and type, so the page's "The Prophet is immune to fear." was
        # the Bleak One's text too. The import words a rule two fighters share for both of them.
        book = Special.objects.filter(campaign__isnull=True, archived_at__isnull=True)
        fanatical = book.get(name="Fanatical", type="Warband - Mordheimers' Fanatics")
        self.assertEqual(fanatical.description, "The model is immune to fear.")
        self.assertEqual(
            set(fanatical.template_fighter_links.values_list("fighter__name", flat=True)),
            {"Prophet", "Bleak One"},
        )
        # its own rule, never an alias of Hardened: three other owners hold a Fanatical that means something else
        # (the Flagellants' and the Pilgrims' auto-passed Leadership tests, Maximilian's those plus his hatreds)
        self.assertNotEqual(fanatical.pk, book.get(name="Hardened", type="Trait").pk)
        others = set(book.filter(name="Fanatical").exclude(pk=fanatical.pk).values_list("type", flat=True))
        self.assertEqual(
            others,
            {
                "Warband - Witch Hunters",
                "Warband - Vampire Hunters of Sylvania",
                "Dramatis Persona - Maximilian the Mad",
            },
        )

    def test_a_rule_two_fighters_share_is_worded_for_every_fighter_who_holds_it(self):
        # One special is seeded per name and type, so the second fighter of a page to hold a rule took the first's
        # wording (catalogue_import/templates.py `_specials_once`) and carried a sentence naming another fighter:
        # the Hunting Cat held "A Wolfhound may only be included...". A wording settled for the page's rule
        # (GENERAL_RULE_WORDINGS) reads for every fighter who holds it, as the Fanatics' Fanatical does.
        book = Special.objects.filter(campaign__isnull=True, archived_at__isnull=True)
        holders = {
            ("Beast Companion", "Warband - Wood Elves, The Asrai Way-farers"): (
                "The model may only be included while the warband holds a Wild Hunter.",
                {"Wolfhound", "Hunting Cat"},
            ),
            ("No Brain", "Warband - The Restless Dead"): (
                "The model never gains experience.",
                {"Zombie", "Skeleton", "Scarecrow"},
            ),
            ("Animosity", "Warband - Forest Goblins"): (
                "The model is subject to the rules for Animosity.",
                {"Braves", "Forest Goblin", "Red Toof Goblin", "Slugga"},
            ),
            ("Undead", "Warband - Tomb Guardians"): (
                "The model is undead and follows all rules for the Undead.",
                {"Tomb Lord", "Liche Priest", "Acolyte", "Skeleton Warrior", "Tomb Guardian"},
            ),
        }
        for (name, type_), (text, fighters) in holders.items():
            rule = book.get(name=name, type=type_)
            self.assertEqual(rule.description, text)
            self.assertEqual(set(rule.template_fighter_links.values_list("fighter__name", flat=True)), fighters)
            # one row, not one per fighter: nothing of this page's rule is named apart any more
            self.assertEqual(list(book.filter(name__startswith=f"{name} (", type=type_)), [])
        # a holder whose rule really says more is not one of them: the Fighting Ape's Animal keeps its own sentence
        ape = book.get(name="Animal (Fighting Ape)", type="Warband - The Cursed Cavalcade")
        self.assertIn("climb and enter buildings", ape.description)

    def test_a_rule_that_only_named_a_skill_is_the_skill_he_starts_with(self):
        # William, 7 Nov 2026, of the Senior Gunnery Officer's Hunter ("See Shooting Skills."): should he start with
        # the skill itself, as one he'd learned? "yes please do that" (catalogue_import/pointer_rules.py)
        officer = TemplateFighter.objects.get(template__slug="gunnery-school-of-nuln", name="Senior Gunnery Officer")
        hunter = Skill.objects.get(campaign__isnull=True, name="Hunter")
        self.assertEqual([link.skill_id for link in officer.skill_links.all()], [hunter.id])
        self.assertFalse(officer.special_links.filter(special__name="Hunter").exists())
        self.assertFalse(Special.objects.filter(description__istartswith="See Shooting Skills").exists())
        maximilian = DramatisPersona.objects.get(campaign__isnull=True, name="Maximilian the Mad")
        self.assertIn("Strongman", maximilian.skill_links.values_list("skill__name", flat=True))
        self.assertFalse(maximilian.special_links.filter(special__name="Strongman").exists())
        prospector = HiredSword.objects.get(campaign__isnull=True, name="Old Prospector")
        self.assertEqual(
            set(prospector.skill_links.values_list("skill__name", flat=True)), {"Wyrdstone Hunter", "Resilient"}
        )

    def test_a_rule_one_beast_holds_is_named_for_it(self):
        # the review (5 Nov 2026: W7): a book rule typed Animal that one beast holds reads "<rule> (<beast>)" in the
        # Boons & Banes pickers ("Save (Temple Dog)", the Rhinox's rarity rule "Rarity (Rhinox)"); one that several
        # hold keeps its name (Battle Schooled), and so does Animal, every animal's (a shared special, William, 25 Nov
        # 2026, which every creature the shop sells holds)
        animal = Special.objects.filter(campaign__isnull=True, type="Animal", archived_at__isnull=True)
        self.assertEqual({row.name for row in animal if not row.name.endswith(")")}, {"Animal", "Battle Schooled"})

        def rules(beast: str) -> set[str]:
            entry = BestiaryEntry.objects.get(name=beast)
            return set(entry.bestiary_entry_specials.values_list("special__name", flat=True))

        temple_dog = {"Fear", "Save (Temple Dog)", "Ferocious Charge (Temple Dog)", "Magical attacks (Temple Dog)"}
        self.assertEqual(rules("Temple Dog"), temple_dog | {"Immune to Poison"})
        self.assertEqual(rules("War Boar"), {"Animal", "Ferocious Charge (War Boar)", "Thick Skinned (War Boar)"})
        self.assertEqual(rules("Rhinox"), {"Rarity (Rhinox)", "Fear", "Bad Tempered (Rhinox)", "Thunderous Charge (Rhinox)"})  # fmt: skip
        self.assertEqual(rules("Cold One"), {"Fear", "Stupidity", "Scaly (Cold One)"})
        self.assertEqual(rules("Gnoblar Fighter"), {"Animal", "Weapons/Armour (Gnoblar)", "Largely Insignificant (Gnoblar)", "Bicker (Gnoblar)"})  # fmt: skip
        self.assertEqual(rules("Crocagator") & {"Animal", "Animal (Mutiny in Marienburg)"}, {"Animal"})
        charge = Special.objects.get(campaign__isnull=True, name="Ferocious Charge (Temple Dog)").description
        self.assertIn("+1 Strength", charge)  # the Temple Dog's own, not the boar's +2S
        # only beasts hold them: off Boons & Banes (William, 7 Nov 2026: "keep bestiary rules from displaying on the
        # boons and banes page"); the shared ones they hold stay general
        kinds = dict(animal.values_list("name", "owner_kind"))
        self.assertEqual({kinds["Save (Temple Dog)"], kinds["Battle Schooled"]}, {"beast"})
        self.assertEqual(kinds["Animal"], "general")  # shared: the templates' animals hold it too
        self.assertEqual(Special.objects.get(campaign__isnull=True, name="Fear").owner_kind, "general")

    def test_border_town_burning_brings_its_beasts_of_the_east(self):
        # William, 7 Nov 2026: "add more to bestiary" (mordheimer's Beasts of the East, read 7 Nov 2026): 27 of the
        # 28 creatures met in battle, never sold, each its profile as printed, the shared rules linked, its own rules
        # ours; the bear joined Marienburg's (William, 15 Nov 2026)
        book = BestiaryEntry.objects.filter(campaign__isnull=True)
        beasts = book.filter(animal_item__campaign_type__slug="border-town-burning")
        self.assertEqual(beasts.count(), 27)
        self.assertEqual(
            set(beasts.values_list("kind", "available_in_shop", "has_profile")), {("creature", False, True)}
        )
        self.assertEqual([beast.name for beast in book.filter(name__startswith="Bear")], ["Bear"])  # one bear

        def rules(beast: str) -> set[str]:
            return set(beasts.get(name=beast).bestiary_entry_specials.values_list("special__name", flat=True))

        ogre = beasts.get(name="Dragon Ogre")
        profile = [getattr(ogre, field) for field in STAT_FIELDS]
        self.assertEqual((profile, ogre.large), ([7, 4, 2, 5, 4, 4, 2, 3, 8], True))
        self.assertEqual(
            rules("Dragon Ogre"), {"Fear", "Large", "Scaly Skin (Dragon Ogre)", "Storm Rage (Dragon Ogre)"}
        )
        kit = ogre.bestiary_entry_items.values_list("item__name", "quantity")
        self.assertEqual(list(kit), [("Double-handed Weapon", 1)])
        daemonic = {"Fear", "Immune to Poison", "Immune to Psychology (Beasts of the East)", "Daemonic Aura (Beasts of the East)"}  # fmt: skip
        self.assertEqual(rules("Plaguebearer"), daemonic | {"Cloud of Flies"})  # the Blessing of Nurgle, the same rule
        self.assertEqual(rules("Hydra"), {"Fear", "Loss of Heads (Hydra)", "Regeneration (Hydra)", "No Pain", "Gigantic Monster (Beasts of the East)"})  # fmt: skip
        written = {name: beasts.get(name=name).written_stats for name in ("Hydra", "Giant", "Man-eating Oak")}
        self.assertEqual(
            written,
            {
                "Hydra": {"attacks": "*"},
                "Giant": {"attacks": "special"},
                "Man-eating Oak": {"movement": "-", "ballistic_skill": "-", "leadership": "-"},
            },
        )
        champion = beasts.get(name="Champion of Chaos").bestiary_entry_skills.values_list("skill__name", flat=True)
        self.assertEqual(set(champion), {"Step Aside", "Mighty Blow", "Resilient", "Sweeping Blow"})
        own = Special.objects.filter(campaign__isnull=True, bestiary_entry_specials__bestiary_entry__in=beasts, type="Animal")  # fmt: skip
        self.assertEqual(set(own.exclude(name="Animal").values_list("campaign_type__slug", flat=True)), {"border-town-burning"})  # fmt: skip

    def test_the_marienburg_bear_and_the_wild_dogs_are_one_row_each(self):
        # William, 15 Nov 2026 (decisions 11 to 13): the Border Town Burning bear and Marienburg's wild dogs are the
        # same beast as ours, so one row holds each
        book = BestiaryEntry.objects.filter(campaign__isnull=True)
        self.assertEqual(list(book.filter(name__in=("Bear (Border Town Burning)", "Wild Dog"))), [])

        def rules(beast: BestiaryEntry) -> set[str]:
            return set(beast.bestiary_entry_specials.values_list("special__name", flat=True))

        bear = book.get(name="Bear")
        self.assertIn("Animal", rules(bear))  # Border Town Burning's rule, on the five Marienburg already held
        self.assertEqual(len(rules(bear)), 6)
        self.assertIn("Bear Handler skill", bear.description)  # who may ally it, from Border Town Burning
        self.assertIn("Dog Handler or Beast Master skill", book.get(name="Wardogs").description)

    def test_the_marienburg_boar_mount_is_the_war_boar(self):
        # William, 16 Nov 2026: "if war boar seems like a copy then it is, make it just the war boar". Marienburg's
        # Wild Boar/Pig was a mount the shop sold at the War Boar's 90 gc, Rare 11 with the War Boar's profile, so
        # the two are one row; Border Town Burning's Wild Boar is a creature allied in battle and stays its own
        book = BestiaryEntry.objects.filter(campaign__isnull=True)
        self.assertEqual(list(book.filter(name="Wild Boar/Pig")), [])
        boar = book.get(name="War Boar")
        rules = set(boar.bestiary_entry_specials.values_list("special__name", flat=True))
        self.assertIn("Animal", rules)  # Marienburg's rule, which the War Boar lacked
        self.assertEqual(book.get(name="Wild Boar").kind, "creature")  # Border Town Burning's, never sold
        item = Item.objects.get(bestiary_entry=boar)
        self.assertIn("wild boar/pig", item.tags)  # a search and a list naming the Marienburg row still find ours

    def test_the_lizardmens_oversized_jaws_and_poison_glands_are_body(self):
        # William, 5 Nov 2026: two of the Sacred markings are bodily (data/special-categories.json), not auras
        markings = Special.objects.filter(template_upgrades__group="Sacred markings").values_list("name", "category")
        self.assertEqual(
            dict(markings), {"Oversized Jaws": "body", "Poison Glands": "body", "Mark of the Old Ones": "aura"}
        )

    def test_skaven_and_clan_pestilens_keep_their_own_maximums(self):
        # the 2026-10-28 data audit: races.json held Clan Pestilens' maximums under the name "Skaven" too, and
        # seed_races upserts by name, so the Skaven race had M5 T5 instead of M6 T4
        self.assertIn("Races import complete. Created: 51, Updated: 0", self.output)
        skaven = {race.name: (race.movement, race.toughness) for race in Race.objects.filter(name__startswith="Skaven")}
        self.assertEqual(skaven, {"Skaven": (6, 4), "Skaven (Clan Pestilens)": (5, 5)})

    def test_the_carnivals_brute_and_tainted_one_are_human_and_the_kroxigor_a_kroxigor(self):
        # the review (5 Nov 2026: W10): mordheimer's "mutant" Brute and Tainted One came in raceless, and so did the
        # Kroxigor ("race": "kroxigor", among the creatures), so a hire of one inherited no race maximum
        fighters = TemplateFighter.objects.filter(
            template__slug__in=("carnival-of-chaos", "lizardmen"), name__in=("Brute", "Tainted One", "Kroxigor")
        )
        races = dict(fighters.values_list("name", "race__name"))
        self.assertEqual(races, {"Brute": "Human", "Tainted One": "Human", "Kroxigor": "Kroxigor"})
        kroxigor = Race.objects.get(name="Kroxigor")  # his profile: he never gains experience
        self.assertEqual((kroxigor.movement, kroxigor.strength, kroxigor.toughness, kroxigor.wounds), (6, 5, 4, 3))

    def test_the_dramatis_personae_are_named_in_one_casing(self):
        # the review (5 Nov 2026: D2): "Aenur, the sword of twilight", "Crow Master, The" and "Drenok Johansen,
        # Wielder Of The Great Axe" (overrides.json persona_names); their own rules' types follow their names
        names = set(DramatisPersona.objects.values_list("name", flat=True))
        wanted = {"Aenur, the Sword of Twilight", "The Crow Master", "Drenok Johansen, Wielder of the Great Axe"}
        self.assertLessEqual(wanted, names)
        self.assertEqual({name for name in names if re.search(r" (Of|The|In|From)\b|, The |­", name)}, set())
        self.assertFalse(Special.objects.filter(type__startswith="Dramatis Persona - Crow Master").exists())
        maximilian = DramatisPersona.objects.get(name="Maximilian the Mad")
        self.assertTrue(maximilian.special_links.filter(special__name="Fear (Maximilian)").exists())  # still his own

    def test_a_wizard_whose_rule_says_more_keeps_it_as_his_own_and_still_casts(self):
        # William, 27 Nov 2026, of the Grandmother: "I can't see that rule in her profile why isn't it there?" A rule
        # of the general Wizard's name linked ours and dropped her text: hers names the four spells she starts with
        grandmother = DramatisPersona.objects.get(name="The Grandmother")
        hers = Special.objects.get(dramatis_persona_specials__dramatis_persona=grandmother, name__startswith="Wizard")
        self.assertEqual((hers.name, hers.type, grandmother.caster), ("Wizard (The Grandmother)", "Dramatis Persona - The Grandmother", "Wizard"))  # fmt: skip
        self.assertIn("four spells", hers.description)
        wizards = Special.objects.filter(campaign__isnull=True, name__startswith="Wizard (", archived_at__isnull=True)
        owners = {row.name: row.owner_kind for row in wizards if row.owner_kind in ("hired_sword", "dramatis_persona")}
        # a template fighter's that says more is his template's (William, 27 Nov 2026): the Liche's two spells
        liche = TemplateFighter.objects.get(template__slug="the-restless-dead", name="Liche")
        self.assertEqual(list(liche.special_links.filter(special__name__startswith="Wizard").values_list("special__name", "special__owner_kind")), [("Wizard (Liche)", "warband")])  # fmt: skip
        necromancer = TemplateFighter.objects.get(template__slug="undead", name="Necromancer")  # only ours
        self.assertEqual(list(necromancer.special_links.filter(special__type="Caster").values_list("special__name", flat=True)), ["Wizard"])  # fmt: skip
        kept = ("Warlock", "Elf Mage", "Witch", "Dark Mage")  # the Fallen Sister's one spell is ours
        self.assertEqual(owners, {f"Wizard ({name})": "hired_sword" for name in kept} | {f"Wizard ({name})": "dramatis_persona" for name in ("Dark Emissary", "Truthsayer", "The Grandmother", "Trancas")})  # fmt: skip
        # ours stays the caster's rule: the templates' Wizards link it, and a hire of a Wizard is given it
        self.assertIsNone(Special.objects.get(campaign__isnull=True, name="Wizard", type="Caster").archived_at)
        # William, 27 Nov 2026: a caster rule that says only that he starts with one at random from his list is ours
        general = {
            name: set(HiredSword.objects.get(name=name).special_links.filter(special__type="Caster").values_list("special__name", flat=True))
            for name in ("The Fallen Sister", "Warrior Priest of Sigmar", "Wolf Priest of Ulric", "White Lady")
        }  # fmt: skip
        self.assertEqual(general, {"The Fallen Sister": {"Wizard"}, "Warrior Priest of Sigmar": {"Priest"}, "Wolf Priest of Ulric": {"Priest"}, "White Lady": {"Wizard"}})  # fmt: skip

    def test_a_persona_who_knows_a_whole_lore_holds_the_books_spells_of_it(self):
        # William, 27 Nov 2026, of Bertha's "knows all six Prayers of Sigmar" and the like: "YES", with no pick more
        bertha = DramatisPersona.objects.get(name__startswith="Bertha")
        prayers = list(bertha.spell_links.values_list("spell__type", "spell__campaign_id"))
        self.assertEqual(prayers, [("Prayers of Sigmar", None)] * 6)
        neekit = DramatisPersona.objects.get(name="Grey Seer Neekit")  # the Horned Rat's six and his own six
        self.assertEqual(Counter(neekit.spell_links.values_list("spell__type", flat=True)), Counter({"Magic of the Horned Rat": 6, "Dramatis Persona - Grey Seer Neekit": 6}))  # fmt: skip

    def test_a_race_is_named_in_the_singular(self):
        # the review (5 Nov 2026: D10): "Skinks" and "Centigors" beside Human and Saurus; Other Beastmen stays (the plan)
        self.assertFalse(Race.objects.filter(name__in=("Skinks", "Centigors")).exists())
        lizardmen = TemplateFighter.objects.filter(template__slug="lizardmen", name__startswith="Skink")
        self.assertEqual(set(lizardmen.values_list("race__name", flat=True)), {"Skink"})
        self.assertEqual(HiredSword.objects.values_list("race__name", flat=True).get(name="Chaos Centaur"), "Centigor")

    def test_both_pirates_lists_keep_their_own_sea_legs(self):
        # the 2026-10-28 data audit: skills.json held a second Pirates list (sourced "TBMF") under the same type; since
        # the skill groups (phase 1a) its Sea Legs is its own skill, "Sea Legs (TBMF)" (William agreed the split), and
        # the two lists are two groups sharing Cutlass Master and Swashbuckler
        # the Marienburg Annual's nine among them (William, 23 Nov 2026); the two Wood Elf Seekers are one (27 Nov 2026)
        # and the Dark Elves' Powerful Build its own, the Night Goblins' Infiltrate Infiltration and Animosity a
        # warband rule (William, 27 Nov 2026); the Battle Monks of Cathay's four (the items audit, 7 Dec 2026); the
        # Pirates of the Cathayan Sea's Art of the Silent Death our Art of Silent Death (William, 8 Dec 2026)
        self.assertIn("Skills import complete. Created: 531, Updated: 0", self.output)
        self.assertIn("If he Falls during a battle", Skill.objects.get(name="Sea Legs").description)
        self.assertIn("swings through rope and rigging", Skill.objects.get(name="Sea Legs (TBMF)").description)
        # and since William merged the lists (27 Nov 2026) one Pirates group holds both Sea Legs
        self.assertFalse(SkillGroup.objects.filter(name="Pirates (TBMF)").exists())
        pirates = set(SkillGroup.objects.get(name="Pirates").skill_links.values_list("skill__name", flat=True))
        self.assertLessEqual(
            {"Sea Legs", "Sea Legs (TBMF)", "Captain Blood", "Cutlass Master", "Treasure Hunter", "Swashbuckler"},
            pirates,
        )

    def test_knives_carry_their_save_modifier_and_two_handed_is_one_shared_rule(self):
        # the 2026-10-28 data audit against mordheimer, kept by the import: the knives carry "+1 Enemy armour save",
        # and "Two Handed" and "Two-handed" are one shared rule
        def holders(name: str) -> set[str]:
            items = Item.objects.filter(campaign__isnull=True, rule_links__rule__name=name)
            return set(items.values_list("name", flat=True))

        knives = {"Dagger", "Disease Dagger", "Fist", "Hobgoblin Poisoned Daggers", "Kitchen Knife", "Main Gauche"}
        knives |= {"Misericordia", "Poison Daggers", "Shortsword", "Spirit Knife", "Starblade", "Thinglash"}
        knives |= {"Leather Whip"}  # the Goblin Raiders' whip gives the enemy +1 to his save, as a dagger does
        knives |= {"Double-Dirks"}  # the Hobgoblin Horde's pair of poisoned daggers
        knives |= {"Gaveleers"}  # the Sealed City's blunt clockwork ammunition gives the enemy +1 to his save
        knives |= {"Pebble", "Sharp Stuff"}  # thrown as their books print them (the items audit, 27 Nov 2026)
        self.assertEqual(holders("+1 Enemy armour save"), knives)
        self.assertEqual(ItemRule.objects.filter(name__iregex=r"^two.handed$").count(), 1)
        self.assertLessEqual({"Boat Hook", "Brazier Iron", "Pike", "Flail", "Halberd"}, holders("Two-handed"))  # fmt: skip

    def test_item_values_match_mordheimer(self):
        # the 2026-10-28 data audit: transcription errors in a price, a save and a strength
        helmet = Item.objects.get(campaign__isnull=True, name="Cooking Pot Helmet")
        self.assertEqual(list(helmet.availabilities.values_list("cost", flat=True)), [8])
        self.assertEqual(Item.objects.get(campaign__isnull=True, name="Mechanical Suit").save_value, "4+")
        self.assertEqual(Item.objects.get(campaign__isnull=True, name="Fighting Claws").strength, "As user")

    def test_the_seeded_bounty_hunter_detail_costs_9_queries(self):
        # PERF-46, CAT-TEST-08 (was pinned: 43 and 45, each of his 8 items read on its own; flipped in PR A)
        client = APIClient()
        client.force_authenticate(user=get_user_model().objects.create_user(username="reader@example.com"))
        hunter = HiredSword.objects.get(name="Bounty Hunter", campaign__isnull=True)
        with CaptureQueriesContext(connection) as captured:
            self.assertEqual(client.get(f"/api/hired-swords/{hunter.id}/").status_code, 200)
        self.assertEqual(len(captured), 9)  # constant whatever the equipment

    def test_the_runesmith_journeymans_hammer_is_gromril(self):
        # weapon materials (19 Nov 2026): the only weapon-material kit row in the catalogue. His "Gromril Hammer" is
        # our Hammer made of gromril; before this it seeded as a plain hammer and the gromril was lost
        runesmith = HiredSword.objects.get(name="Runesmith Journeyman", campaign__isnull=True)
        lines = runesmith.item_links.exclude(material="").values_list("item__name", "material", "shown_as")

        held = list(lines)
        self.assertEqual(held, [("Hammer", "gromril", "")])
        # the item's own name, so his card reads "Gromril Hammer"
        item_name, material, shown_as = held[0]
        self.assertEqual(copy_name(material, shown_as, item_name), "Gromril Hammer")

    def test_every_seeded_link_resolves(self):
        # BUG-54, CAT-TEST-13 (was pinned: 16 links unresolved; flipped in PR A: prefixes stripped, apostrophes
        # straightened, aliases added, Animal items cached as they are written; the Giant Spider's S0, set aside by
        # decision 8, is checked in the next test)
        self.assertEqual(self.unresolved(self.output), [])
        links = {
            ("Highwayman", "Riding/Draft Horse"),
            ("Roadwarden", "Riding/Draft Horse"),
            ("Freelancer", "Warhorse"),
            ("Hobgoblin Scout", "Giant Wolf"),
            ("Priest of Morr", "Double-handed Weapon"),
        }
        equipped = set(HiredSwordItem.objects.values_list("hired_sword__name", "item__name"))
        self.assertLessEqual(links, equipped)
        # the Ninja's are the Battle Monks of Cathay's own, never Leap and Lightning Reflexes, which do other things
        # (the items audit, 7 Dec 2026)
        ninja = set(HiredSwordSkill.objects.filter(hired_sword__name="Ninja").values_list("skill__name", flat=True))
        self.assertLessEqual({"Leap of Faith", "Lightning Speed"}, ninja)
        self.assertFalse({"Leap", "Lightning Reflexes"} & ninja)
        knight = HiredSwordSkill.objects.filter(hired_sword__name="Knight of the White Wolf").values_list("skill__name", flat=True)  # fmt: skip
        self.assertIn("Ride [Animal]", knight)

    def test_no_seeded_profile_attacks_with_strength_0(self):
        # BUG-54's last part, CAT-TEST-13: the Giant Spider was seeded with S0; mordheimer gives "3(4)", S3 with its
        # Poisoned Attack counting as S4
        for model in (BestiaryEntry, HiredSword):
            with self.subTest(model=model.__name__):
                self.assertFalse(model.objects.filter(strength=0, attacks__gt=0).exists())
        self.assertEqual(BestiaryEntry.objects.get(name="Giant Spider").strength, 3)

    def test_hired_swords_take_mordheimers_initiative_skill_lists_and_races(self):
        # the 2026-10-28 data audit: the Norse Shaman had I3, the Human Scout lacked Shooting and the Mule Skinner
        # Academic, and nine race labels matched no book race; five of them name one under mordheimer's race, and
        # two more take the book race that fits (a Chaos Centaur is a Centigor-sized centaur, and the bestiary says
        # "Gnoblars count as Greenskins"); the Bone Goliath (undead construct) takes Undead, the race the warband
        # templates brought in (a Human's maximum), and the Chaos Fury (daemon) has none
        shaman, scout, skinner = (HiredSword.objects.get(name=name) for name in ("Norse Shaman", "Human Scout", "Mule Skinner"))  # fmt: skip
        self.assertEqual(shaman.initiative, 4)
        self.assertLessEqual({"Combat", "Shooting", "Speed"}, set(scout.available_skill_types))
        self.assertLessEqual({"Combat", "Academic", "Strength"}, set(skinner.available_skill_types))
        races = dict(HiredSword.objects.values_list("name", "race__name"))
        # the Sealed City's Clocked crook and Reactivated archivist are clockwork constructs, of no race at all, and
        # the Marienburg Annual's Ex-Blood Bowl Player takes the race of whoever hires him
        raceless = {"Chaos Fury", "Clocked Crook", "Reactivated Archivist", "Ex-Blood Bowl Player"}
        self.assertEqual({name for name, race in races.items() if race is None}, raceless)
        mapped = {"Chameleon Skink": "Skink", "Dark Elf Assassin": "Elf", "Shadow Warrior": "Elf"}
        mapped |= {"Wood Elf Hunter": "Elf", "Ungor Trapper": "Ungor"}
        mapped |= {"Chaos Centaur": "Centigor", "Ninja Gnoblar": "Goblin", "Bone Goliath": "Undead"}
        self.assertEqual({name: races[name] for name in mapped}, mapped)

    def test_the_ogre_keeps_both_swords_and_the_fees_are_structured(self):
        # the bestiary rewrite: the browser's hire copy dropped quantities and formulas; the catalogue keeps them
        ogre = HiredSword.objects.get(name="Ogre Bodyguard")
        ninja = HiredSword.objects.get(name="Ninja")
        rat_ogre = HiredSword.objects.get(name="Clan Skryre Rat Ogre")

        self.assertIn(("Sword", 2), set(ogre.item_links.values_list("item__name", "quantity")))
        # the fees and skill lists step: the fees are mordheimer's, read as kind, gold, dice and resources
        self.assertEqual(ninja.hire_fee, make_fee(gold=70, dice=3))
        self.assertEqual(ninja.upkeep_fee, make_fee("none"))
        self.assertEqual(rat_ogre.upkeep_fee, make_fee(resources=[("Wyrdstone", 1)]))
        priest = HiredSword.objects.get(name="Priest of Morr")
        self.assertEqual((priest.hire_fee["kind"], priest.upkeep_fee["kind"]), ("replaces_hero", "none"))
        belandysh = DramatisPersona.objects.get(name__startswith="Belandysh")
        self.assertEqual(belandysh.hire_fee, make_fee(gold=90, resources=[("Campaign points", 5)]))
        bertha = DramatisPersona.objects.get(name__startswith="Bertha")
        self.assertEqual(bertha.hire_fee["kind"], "special")
        sigmund = DramatisPersona.objects.get(name__startswith="Sigmund")
        self.assertEqual((sigmund.hire_fee["gold"], sigmund.upkeep_fee), (70, make_fee(gold=35)))
        self.assertIn("one body part", sigmund.hire_fee["note"])
        self.assertEqual(HiredSword.objects.get(name="Halfling Thief").upkeep_fee, make_fee(gold=15, note="15 gc*"))
        self.assertEqual((ogre.race.name if ogre.race else None, ogre.race_label), ("Ogre", "Ogre"))

    def test_the_cardinal_of_contagion_is_in_as_his_page_prints_him(self):
        # he was left out of the facebook sheets because his stat line sits under a mangled header (A before W).
        # William, 13 Nov 2026: "Those stats are correct he is meant to have lots of wounds", so he is read under
        # the printed header: Toughness 1 and Wounds 3, deliberately. 40 gc plus the mutation he must buy, 15 gc
        # upkeep, and only the three Chaos warbands his page names may hire him.
        cardinal = HiredSword.objects.get(name="Cardinal of Contagion")
        # his page prints "M Ws Bs S T A W I Ld" over "4 2 3 3 1 1 3 3 7": Attacks before Wounds, so A 1 and W 3
        self.assertEqual(
            {field: getattr(cardinal, field) for field in STAT_FIELDS},
            {
                "movement": 4,
                "weapon_skill": 2,
                "ballistic_skill": 3,
                "strength": 3,
                "toughness": 1,
                "wounds": 3,
                "initiative": 3,
                "attacks": 1,
                "leadership": 7,
            },
        )
        self.assertEqual(cardinal.hire_fee, make_fee(gold=40, note="Plus the cost of the mutation he must buy."))
        self.assertEqual(cardinal.upkeep_fee, make_fee(gold=15))
        self.assertEqual((cardinal.rating, cardinal.grade, cardinal.race_label), (15, "3", "Human"))
        self.assertFalse(cardinal.for_everyone)
        self.assertEqual(
            sorted(cardinal.warband_links.values_list("warband_type__slug", "excluded")),
            [("beastmen-raiders", False), ("carnival-of-chaos", False), ("cult-of-the-possessed", False)],
        )
        self.assertEqual(cardinal.available_skill_types, ["Academic"])
        self.assertEqual(
            sorted(cardinal.item_links.values_list("item__name", flat=True)),
            ["Dagger", "Healing Herbs", "Pox Staff"],
        )
        rules = dict(cardinal.special_links.values_list("special__name", "special__type"))
        own = "Hired Sword - Cardinal of Contagion"  # no earlier owner holds any of the three names
        self.assertEqual(rules, {"Mutant": own, "Contagious": own, "Blessings of Nurgle": own})

    def test_the_pox_staff_is_an_item_with_no_price_row_so_the_store_never_offers_it(self):
        # William, 13 Nov 2026: "Add it in, it should be an item ideally hidden from the store if specific to a
        # hired sword/dramatis". No new flag: an item with no price row has nothing anyone can buy at, so who-can
        # makes no offer for it (who_can.py: `offer` returns None) and the store leaves it out, as test_who_can.py's
        # "Nothing to buy" already pins. It counts as a club, so it links the club's Concussion and adds its own.
        staff = Item.objects.get(name="Pox Staff", campaign__isnull=True)
        self.assertEqual((staff.type, staff.subtype, staff.strength), ("Weapon", "Melee", "As user"))
        assert staff.campaign_type is not None
        self.assertEqual(staff.campaign_type.slug, "grade-3")
        self.assertEqual(staff.availabilities.count(), 0)
        links = list(staff.rule_links.all())
        self.assertEqual([link.rule.name if link.rule else link.name for link in links], ["Concussion", "Pox"])
        self.assertIn("loses 1 Toughness for the rest of that combat phase", links[1].text)
        self.assertTrue(links[1].text.endswith("Undead, possessed and daemonic models are not affected."))
        # the Cardinal carries it, and no longer carries a rule of his own for it
        cardinal = HiredSword.objects.get(name="Cardinal of Contagion")
        self.assertIn("Pox Staff", cardinal.item_links.values_list("item__name", flat=True))
        self.assertNotIn("Pox Staff", cardinal.special_links.values_list("special__name", flat=True))

    def test_the_cardinals_blessings_of_nurgle_are_a_rule_of_his_and_never_a_skill_group(self):
        # William, 13 Nov 2026: "yeah just give him the special dont make a skill out of it". His page lists the
        # Blessings of Nurgle as a second skill list, but we hold the Blessings as specials (one per Blessing, each
        # priced, bought as the Carnival's template upgrades), not as skills. So he holds one rule of his own that
        # says what he may take, and no group is made for him: he learns Academic skills and nothing else.
        cardinal = HiredSword.objects.get(name="Cardinal of Contagion")
        self.assertEqual(cardinal.available_skill_types, ["Academic"])
        self.assertFalse(SkillGroup.objects.filter(name__icontains="Blessing").exists())
        self.assertFalse(SkillGroup.objects.filter(name__icontains="Cardinal of Contagion").exists())
        self.assertFalse(cardinal.skill_links.exists())
        # his own rule: no shared rule of ours says this
        rule = Special.objects.get(name="Blessings of Nurgle", type="Hired Sword - Cardinal of Contagion")
        self.assertIn(rule.pk, cardinal.special_links.values_list("special_id", flat=True))
        self.assertIn("may take a Blessing of Nurgle", rule.description)
        self.assertIn("above his original maximum", rule.description)  # the Wounds his page lets a Blessing raise
        # he holds no Blessing yet: which one he takes is the player's, later, and each is a general special of ours
        blessings = Special.objects.filter(campaign__isnull=True, archived_at__isnull=True, type="Blessing of Nurgle")
        self.assertEqual(blessings.count(), 7)
        self.assertFalse(cardinal.special_links.filter(special__in=blessings).exists())

    def test_who_may_hire_and_learn_comes_from_the_import(self):
        # the items rebuild: every hired sword names who may hire him (mordheimer's lists); since the skill groups
        # (phase 1a) the core groups are for everyone and a warband's group names its warbands
        # Mutiny in Marienburg's "any warband except Skaven" is everyone with one exclusion, so his lines are only
        # exclusions and he stays for everyone
        everyone = HiredSword.objects.filter(for_everyone=True)
        self.assertFalse(everyone.filter(warband_links__excluded=False).exists())
        # broheim's pages read "any warband may hire him" for seven, who name no warband at all, and the Marienburg
        # Annual's "any race" for its Ex-Blood Bowl Player; everyone else does
        open_to_all = set(HiredSword.objects.filter(warband_links__isnull=True).values_list("name", flat=True))
        self.assertEqual(
            open_to_all,
            {
                *("Alchemist", "Barber Surgeon", "Dark Maiden", "Genie", "Knight Panther", "Lazar"),
                *("Reactivated Archivist", "Ex-Blood Bowl Player"),
            },
        )
        self.assertFalse(HiredSword.objects.filter(for_everyone=False, warband_links__isnull=True).exists())
        # the Marienburg Annual's eight and its eight battle wizards sit in its setting; its Sneaky Git is "any
        # warband except" five
        annual = HiredSword.objects.filter(campaign_type__slug="marienburg-annual")
        self.assertEqual(annual.count(), 16)
        # and its five dramatis personae, Haggard's spells read in the lore each names (Lifestealer is four lores')
        self.assertEqual(DramatisPersona.objects.filter(campaign_type__slug="marienburg-annual").count(), 5)
        haggard = DramatisPersona.objects.get(name__startswith="Slave Master Haggard")
        lores = dict(haggard.spell_links.values_list("spell__name", "spell__type"))
        self.assertEqual((lores["Lifestealer"], lores["Lava Flow"]), ("Necromancy", "Rituals of Hashut"))
        self.assertEqual(lores["Combustion"], f"Dramatis Persona - {haggard.name}")
        git = annual.get(name="Hobgoblin Sneaky Git")
        self.assertEqual((git.for_everyone, git.warband_links.filter(excluded=True).count()), (True, 5))
        self.assertEqual(set(annual.get(name="Chaos Berserker").skill_links.values_list("skill__name", flat=True)), {"Ambidextrous", "Pit Fighter", "Mighty Blow", "Step Aside"})  # fmt: skip
        self.assertTrue(SkillGroup.objects.get(name="Speed").for_everyone)
        skaven = SkillGroup.objects.get(name="Skaven")
        self.assertFalse(skaven.for_everyone)
        self.assertTrue(skaven.warband_links.exists())
        self.assertIn("Tail Fighting", skaven.skill_links.values_list("skill__name", flat=True))
        # William, 6 Nov 2026: "the MiM group is called militant mootlanders and should have their own skills"
        moot = SkillGroup.objects.get(name="Militant Mootlanders")
        learners = list(moot.warband_links.values_list("warband_type__slug", "warband_type__name", "warband_group"))
        self.assertEqual(learners, [("militiant-mootlanders", "Militant Mootlanders", None)])  # the slug the source's
        self.assertIn("Tea-leaf", moot.skill_links.values_list("skill__name", flat=True))
        self.assertFalse(SkillGroup.objects.filter(name="Halflings").exists())  # the 2a Halflings learn none of it

    def test_williams_skill_list_decisions_are_seeded(self):
        # the fees and skill lists step: the import's skills with his decisions, each list's decision now its group's
        def group(name: str) -> SkillGroup:
            return SkillGroup.objects.get(name=name, campaign__isnull=True)

        def learners(name: str) -> set[str]:
            return set(group(name).warband_links.values_list("warband_type__slug", flat=True))

        def holds(name: str) -> set[str]:
            return set(group(name).skill_links.values_list("skill__name", flat=True))

        large = group("Large Special")
        self.assertEqual((len(holds("Large Special")), large.large_only, large.for_everyone), (5, True, True))
        self.assertEqual(list(SkillGroup.objects.filter(large_only=True)), [large])
        # the Marienburg Annual p. 9: a Large warrior knows one Large skill at a time (William, 23 Nov 2026)
        self.assertIn("one Large skill at a time", large.learn_note)
        # its new Strength and Combat skills sit in the group it prints them under, in its own setting, and its
        # errata Resilience is a skill apart from Clan Pestilens' (William, 23 Nov 2026)
        annual = {"Splintering Blow", "Beat Down", "Fortitude", "Impressive Bulk", "Resilience (Annual)"}
        self.assertLessEqual(annual, holds("Strength"))
        self.assertLessEqual({"Ambidextrous", "Man at Arms", "Frightful Crack", "Weak Spot"}, holds("Combat"))
        in_annual = Skill.objects.filter(campaign_type__slug="marienburg-annual")
        # and Play Dead, Nibbles's (its earliest adopter: 27 Nov 2026), and the battle wizards' 17 attributes
        # (8 Dec 2026)
        self.assertEqual(in_annual.count(), 27)
        self.assertIn("-1 on the critical hit chart", Skill.objects.get(name="Resilience (Annual)").description)
        self.assertIn("Toughness is increased by +1", Skill.objects.get(name="Resilience").description)
        vampires = group("Undead Vampires")
        self.assertEqual((vampires.learn_note, vampires.for_everyone, learners("Undead Vampires")), ("Vampire only", False, {"undead"}))  # fmt: skip
        self.assertIn("Mist Form", holds("Undead Vampires"))
        self.assertEqual(learners("Skaven Metal Mongers"), {"metal-mongers"})
        self.assertEqual(learners("Pirates"), {"pirates"})
        self.assertTrue(group("Animal").for_everyone)
        self.assertIn("Falconer", holds("Animal"))
        inventor = Skill.objects.get(name="Master Inventor")
        self.assertEqual(learners("Dwarf Exiled Engineers"), {"guild-of-disgraced-engineers"})
        self.assertIn("Master Inventor", holds("Dwarf Exiled Engineers"))
        self.assertEqual(inventor.campaign_type.slug if inventor.campaign_type else None, "mutiny-in-marienburg")
        self.assertIn("D3+1 inventions", inventor.description)
        self.assertNotIn("Master Inventor", Skill.objects.get(name="Quick Thinker").description)
        gone = ("Skills list prohibitions", "New Skill")
        self.assertFalse(Skill.objects.filter(name__in=gone).exists())
        # mordheimer's Strigany list stays out (no Strigany type); the Channel Rats' PDF, the River Strigany, brings
        # their skills as the Channel Rats' group, Songster one skill with the Slayer Cult's
        strigany = {"Prize-fighter", "Knowledge of Myths and Legends", "Animal Charmer", "Songster", "Bull Rush"}
        self.assertLessEqual(strigany, holds("Channel Rats"))
        self.assertEqual(learners("Channel Rats"), {"channel-rats"})
        self.assertEqual(Skill.objects.filter(name__startswith="Animal Charmer").count(), 1)

    def test_skill_groups_merge_split_and_add_as_william_agreed(self):
        # the skill groups (phase 1a): a name in several lists is one skill in each list's group, six stay two skills,
        # and nine groups are new, each its warband type's alone
        infiltration = Skill.objects.get(name="Infiltration")
        held_by = set(infiltration.group_links.values_list("group__name", flat=True))
        # the Night Goblins' Infiltrate is Infiltration (William, 27 Nov 2026)
        self.assertEqual(held_by, {"Dark Elf", "Sea Ghosts", "Skaven", "Skaven Metal Mongers", "Horned Hunters", "Night Goblins", "Night Goblins (MIC)", "Druchii", "Ogre Hunting Party", "Wood Elves of Athel Loren", "Wood Elves of Arden", "Channel Rats", "Underworld Alliance", "Dark Elf Corsairs", "Woodsmen de Artois", "Lothern Sea Patrol", "Silent Brotherhood", "Arabyan Thieves", "Skaven of Karak Azgal", "Night Goblins (Karak Azgal)", "Hobgoblin Horde", "The Innocents", "Assassin Squad", "Dwarf Grudgebearers", "Goblin Raiders", "Skaven Clan Skryre (Athel Loren)"})  # fmt: skip
        self.assertTrue(infiltration.description.startswith("A warrior with this skill is always placed"))
        self.assertEqual(set(Skill.objects.get(name="Infiltration (Skink)").group_links.values_list("group__name", flat=True)), {"Skink", "Lizardmen (Lustria)"})  # fmt: skip
        self.assertTrue(Skill.objects.filter(name="Battle Tongue").exists())
        self.assertFalse(Skill.objects.filter(name="Battle tongue").exists())
        cavalcade = SkillGroup.objects.get(name="Cursed Cavalcade")
        self.assertEqual(set(cavalcade.skill_links.values_list("skill__name", flat=True)), {"Noblesse Obliges", "Torturer", "Duelist"})  # fmt: skip
        self.assertEqual(list(cavalcade.warband_links.values_list("warband_type__slug", flat=True)), ["cursed-cavalcade"])  # fmt: skip
        self.assertFalse(cavalcade.for_everyone)
        dwarves = SkillGroup.objects.get(name="Dwarves").warband_links.values_list("warband_type__slug", flat=True)
        self.assertEqual(
            list(dwarves), ["dwarf-treasure-hunters", "dwarf-guildsmen", "dwarf-slayers", "dwarf-grudgebearers"]
        )  # skill_group_learners: the warband it is named after, the Karak Azgal warbands whose heroes learn from it,
        # and the Dwarf Grudgebearers, whose own skill table is this list
        sea_ghosts = SkillGroup.objects.get(name="Sea Ghosts").warband_links.values_list(
            "warband_type__slug", flat=True
        )
        self.assertEqual(list(sea_ghosts), ["sea-ghosts"])
        self.assertFalse(SkillGroup.objects.filter(name="Strigany").exists())  # no Strigany warband type
        hunters = SkillGroup.objects.get(name="Horned Hunters").skill_links.values_list("skill__name", flat=True)
        self.assertIn("Pathfinder (Horned Hunters)", hunters)  # the hired sword's Pathfinder keeps the bare name
        amazons = SkillGroup.objects.get(name="Amazons").warband_links.values_list("warband_group__slug", flat=True)
        self.assertEqual(list(amazons), ["amazons"])  # both Amazons types, stored as their group

    def test_the_dark_mage_casts_from_his_six_spells(self):
        # BUG-54, CAT-TEST-13: the "1 - " to "6 - " prefixes kept his spells from matching; they are his own spells,
        # written as book spells with the roll from the prefix and the difficulty from the text, in the lore his rules
        # name them by, Dark Magic (the review, 5 Nov 2026: D3; they were "Hired Sword - Dark Mage"). They are his lore,
        # not spells he knows (William, 27 Nov 2026: "Yes give them random correct number of spells"): he picks one
        dark_mage = HiredSword.objects.get(name="Dark Mage")
        self.assertEqual((dark_mage.available_spell_types, dark_mage.spell_links.count()), (["Dark Magic", "Lesser Magic"], 0))  # fmt: skip
        lores = {
            name: (row.available_spell_types, row.spell_picks, row.spell_links.count())
            for name in ("Dark Maiden", "White Lady", "Priest of Morr (Mousillon)")
            for row in [HiredSword.objects.get(name=name)]
        }
        self.assertEqual(lores, {"Dark Maiden": (["Spells of Wrath"], 2, 0), "White Lady": (["Spells of the Lake"], None, 0), "Priest of Morr (Mousillon)": (["Rituals of Morr"], 2, 0)})  # fmt: skip
        self.assertTrue(Spell.objects.filter(type="Rituals of Morr", is_prayer=True).exists())
        # the Necromancer "starts with the spells Awakening and Death Vision" (William, 27 Nov 2026: yes, fixed)
        necromancer = HiredSword.objects.get(name="Necromancer")
        known = set(necromancer.spell_links.values_list("spell__type", "spell__name"))
        self.assertEqual(known, {("Necromancy", "Spell of Awakening"), ("Necromancy", "Death Vision")})
        self.assertEqual((necromancer.available_spell_types, necromancer.spell_picks), (["Necromancy"], None))
        spells = Spell.objects.filter(campaign__isnull=True, type="Dark Magic").order_by("roll")

        self.assertEqual(
            [(spell.roll, spell.name, spell.dc, spell.type) for spell in spells],
            [
                (1, "Banishment", "8", "Dark Magic"),
                (2, "Soul Render", "8", "Dark Magic"),
                (3, "Shade Mount", "8", "Dark Magic"),
                (4, "Jozun's Decay", "9", "Dark Magic"),
                (5, "Cowl of Pain", "6", "Dark Magic"),  # "Cowel" (the spells audit's L3)
                (6, "Doom & Dark", "7", "Dark Magic"),
            ],
        )

    def _campaign_with_an_axe_and_half_price_armour(self) -> tuple[Campaign, Item]:
        campaign = Campaign.objects.create(name="Shards", join_code="SHARDS")
        axe = Item.objects.create(name="Axe", type="Weapon", subtype="Melee", campaign=campaign)
        ItemAvailability.objects.create(item=axe, cost=25)
        sync_half_price_armour_for_campaign(campaign.id)
        return campaign, axe

    def test_reseeding_with_a_campaign_axe_and_half_price_armour_leaves_the_campaign_rows_alone(self):
        # BUG-17, CAT-TEST-12: the second run must update the book, keep the campaign's rows and add no duplicates
        campaign, axe = self._campaign_with_an_axe_and_half_price_armour()
        campaign_rows = set(Item.objects.filter(campaign=campaign).values_list("id", "name"))

        output = seed_all()

        self.assertIn("All seed commands completed successfully!", output)
        self.assertEqual(Item.objects.filter(campaign__isnull=True).count(), self.seeded["Item"])
        self.assertEqual(set(Item.objects.filter(campaign=campaign).values_list("id", "name")), campaign_rows)
        self.assertEqual(axe.availabilities.get().cost, 25)

    def test_a_reseed_rewrites_the_book_axe_beside_a_same_named_campaign_axe(self):
        # BUG-17 (was pinned: the Axe, the first item in standard-items.json, matched the book Axe and the campaign's,
        # so seed_items stopped before writing any item; flipped in PR A)
        campaign, axe = self._campaign_with_an_axe_and_half_price_armour()
        Item.objects.filter(campaign__isnull=True, name="Axe").update(flavour="stale")

        seed_all()

        self.assertNotEqual(Item.objects.get(name="Axe", campaign__isnull=True).flavour, "stale")
        self.assertEqual(Item.objects.get(id=axe.id).campaign_id, campaign.id)

    def test_a_reseed_rewrites_every_book_armour_and_leaves_the_clones(self):
        # BUG-17 (was pinned: every clone shared its book armour's name and type, so seed_items crashed on the first
        # armour with the items before it already rewritten; flipped in PR A: the book only, and atomic)
        campaign = Campaign.objects.create(name="Shards", join_code="SHARDS")
        sync_half_price_armour_for_campaign(campaign.id)
        clones = set(Item.objects.filter(campaign=campaign).values_list("id", "replaces_id"))
        Item.objects.filter(campaign__isnull=True, name__in=["Axe", "Wyrdstone Pendulum"]).update(flavour="stale")

        seed_all()

        self.assertNotEqual(Item.objects.get(name="Axe").flavour, "stale")
        self.assertNotEqual(Item.objects.get(name="Wyrdstone Pendulum").flavour, "stale")
        self.assertEqual(set(Item.objects.filter(campaign=campaign).values_list("id", "replaces_id")), clones)

    def test_a_reseed_leaves_the_campaigns_versions_alone_and_a_rule_still_skips_a_hand_made_one(self):
        # CAT-TEST-12 with PR C's versions: a reseed rewrites the book and resyncs the half-price rule; the versions
        # keep their ids, books and prices, and the hand-made Heavy Armour version stays out of the rule
        campaign = Campaign.objects.create(name="Shards", join_code="SHARDS")
        CampaignHouseRule.objects.create(campaign=campaign, title="Half price", effect_key="half_price_armour")
        book_axe = Item.objects.get(campaign__isnull=True, name="Axe")
        heavy = Item.objects.get(campaign__isnull=True, name="Heavy Armour")
        axe = Item.objects.create(name="Axe", type=book_axe.type, campaign=campaign, replaces=book_axe)
        ItemAvailability.objects.create(item=axe, cost=25)
        mine = Item.objects.create(name="Heavy Armour", type=heavy.type, subtype=heavy.subtype, campaign=campaign, replaces=heavy)  # fmt: skip
        sync_half_price_armour_for_campaign(campaign.id)
        versions = set(Item.objects.filter(campaign=campaign).values_list("id", "replaces_id", "generated_effect_key"))

        output = seed_all()

        self.assertIn("All seed commands completed successfully!", output)
        self.assertEqual(set(Item.objects.filter(campaign=campaign).values_list("id", "replaces_id", "generated_effect_key")), versions)  # fmt: skip
        self.assertEqual(Item.objects.filter(replaces=heavy, campaign=campaign).get().id, mine.id)
        self.assertEqual(axe.availabilities.get().cost, 25)
