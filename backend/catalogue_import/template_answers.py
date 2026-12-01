"""William's settled answers for the warband templates (the templates plan, version 5.2, and the phase 1b brief, 4 Nov
2026), as data the import reads: change them here and rebuild. Keys are the snapshot's page slugs
(`sources/testwarbands-2026-10-31/warbands/<page>.json`) and its fighters' names."""

from typing import Any

# Pages that serve several of our types, each type with the variant it presets ("": the player picks one).
# Mercenaries: all four Mercenary types; Tileans: all four Tilean types; Norse: TC13 only (BTB's waits for its PDF).
TEMPLATE_TYPES: dict[str, dict[str, str]] = {
    "mercenaries": {
        "reiklanders": "reikland",
        "middenheimers": "middenheim",
        "marienburgers": "marienburg",
        "ostermarkers": "",
    },
    "tileans": {"miragleans": "miragliano", "remasens": "remas", "trantios": "trantio", "tileans": ""},
    # William, 12 Nov 2026: one template, two types. Both Norse Explorers types point at this one mordheimer page;
    # its Border Town Burning PDF has no page of its own, and deleting that type would take the Norse out of a
    # Border Town Burning campaign, since a setting gates what is in play. The page has no variants, so neither
    # type presets one, and the template keeps the first type's setting, Lustria, the earlier of the two.
    "norse": {"norse-explorers-tc13": "", "norse-explorers-btb": ""},
    # William, 11 Nov 2026: "Orc Pirates & Savage Orcs should just be 2 variants of the orc mob ... correctly
    # pointing at their settings". Each type presets its own variant, so no one picks another setting's warband.
    "orc-mob": {"orc-mob": "orc-mob", "orc-pirates": "orc-pirates", "savage-orcs-sar": "savage-orcs"},
}

# Each page's variants in order: key, name, the snapshot's skill-table subfaction and its rule heading.
VARIANTS: dict[str, list[dict[str, str]]] = {
    "mercenaries": [
        {"key": "reikland", "name": "Reikland", "subfaction": "Reikland Mercenaries", "heading": "Reikland"},
        {"key": "middenheim", "name": "Middenheim", "subfaction": "Middenheim Mercenaries", "heading": "Middenheim"},
        {"key": "marienburg", "name": "Marienburg", "subfaction": "Marienburg Mercenaries", "heading": "Marienburg"},
    ],
    "tileans": [
        {"key": "miragliano", "name": "Miragliano", "subfaction": "Miragleans", "heading": "Miragleans"},
        {"key": "remas", "name": "Remas", "subfaction": "Remasens", "heading": "Remasens"},
        {"key": "trantio", "name": "Trantio", "subfaction": "Trantios", "heading": "Trantios"},
    ],
    # the Sartosa PDF's two halves, each "the exact same rules as the Da Mob Warband with the following changes":
    # their pages fold in (sources/pdf-warbands/orc-pirates.json, savage-orcs-sar.json; `variantOf`)
    "orc-mob": [
        {"key": "orc-mob", "name": "Orc Mob", "subfaction": "", "heading": ""},
        {"key": "orc-pirates", "name": "Orc Pirates", "subfaction": "", "heading": ""},
        {"key": "savage-orcs", "name": "Savage Orcs", "subfaction": "", "heading": ""},
    ],
    "marauders-of-chaos": [
        {"key": "norse", "name": "The Norse", "subfaction": "The Norse", "heading": "The Norse"},
        {"key": "kurgan", "name": "The Kurgan", "subfaction": "The Kurgan", "heading": "The Kurgan"},
        {"key": "hung", "name": "The Hung", "subfaction": "The Hung", "heading": "The Hung"},
    ],
}
# A rule heading that is no variant of the page but one of its warband types (William, 4 Nov 2026: take
# recommendations): the Ostermarkers' rules are for the ostermarkers type, whichever skill table they pick
RULE_TYPES: dict[str, dict[str, str]] = {"mercenaries": {"Ostermark": "ostermarkers"}}

# A variant's rule that changes a number, as data (William, 4 Nov 2026: take recommendations). Each fighter's profile
# change by page, variant and fighter, added to his stat (a written value keeps what follows its number) ...
VARIANT_STATS: dict[str, dict[str, dict[str, dict[str, int]]]] = {
    "mercenaries": {
        "reikland": {"Marksman": {"ballistic_skill": 1}},  # "All Marksmen therefore add +1 to their Ballistic Skill"
        "middenheim": {"Mercenary Captain": {"strength": 1}, "Champion": {"strength": 1}},  # "Strength 4 instead of 3"
    },
    "tileans": {  # "The leadership value of a Remasen captain, champion and young blood are always one point higher"
        "remas": {"Captain": {"leadership": 1}, "Champion": {"leadership": 1}, "Youngblood": {"leadership": 1}},
    },
}
# ... a fighter's most in a variant (None: any number) ...
VARIANT_COUNTS: dict[str, dict[str, dict[str, int | None]]] = {
    "marauders-of-chaos": {"kurgan": {"Warhound of Chaos": None}},  # "any number of Warhounds of Chaos"
}
# ... and a variant's own starting gold, most warriors and bonus to find rare items (phase 3: the store's rare search
# starts there; `rare_bonus_except`, the items it leaves alone, by name)
VARIANT_TERMS: dict[str, dict[str, dict[str, object]]] = {
    "mercenaries": {
        # "an extra 100 gold crowns (600 in total)"; "a +1 bonus when attempting to find rare items"
        "marienburg": {"starting_gold": 600, "rare_bonus": 1},
    },
    "marauders-of-chaos": {
        "norse": {"rare_bonus": 1},  # "a +1 to their rarity rolls when searching during the post-game sequence"
        # "suffers –1 when rolling to find Rare items except for Great Axes and Barbed Whips"
        "kurgan": {"rare_bonus": -1, "rare_bonus_except": ["Great Axe", "Barbed Whip"]},
        "hung": {"max_models": 12},  # "The maximum number of warriors in the warband is 12"
    },
}
# A list line only one variant has (phase 3): page -> (variant, list key, item, list price). The Kurgan's "Heroes and
# Chaos Marauder Henchmen may use bows (cost: 10 gold crowns, availability: common)", on the lists they buy from; the
# Hung's "Warhorses always cost 40 gold crowns to the warband", on the heroes' list, since "all Heroes ...
# automatically have the Ride Warhorse skill"
VARIANT_LINES: dict[str, list[tuple[str, str, str, int]]] = {
    "marauders-of-chaos": [
        ("kurgan", "hero-equipment-list", "Bow", 10),
        ("kurgan", "henchmen-equipment-list", "Bow", 10),
        ("hung", "hero-equipment-list", "Warhorse", 40),
    ],
}
# A book line that only one variant may buy (the review, William, 5 Nov 2026: W11): page -> (variant, list key, our
# item). The Mercenaries' Wolfcloak is on the list the three cities share, but the item names the Middenheimers alone
# of the Mercenaries (its price is "the expense of traveling to Middenheim and taking part in a hunt")
VARIANT_ONLY: dict[str, list[tuple[str, str, str]]] = {
    "mercenaries": [("middenheim", "mercenary-equipment", "Wolfcloak")],
}
# Skills a variant gives every hero, by name (phase 3): the Hung's "all Heroes ... automatically have the Ride Warhorse
# skill" is our Ride [Animal] (the mounted rules' Ride skill; the only special named Ride Warhorse is the Merchant
# Caravans' Knights Vanguard's own)
VARIANT_HERO_SKILLS: dict[str, dict[str, list[str]]] = {"marauders-of-chaos": {"hung": ["Ride [Animal]"]}}

# The upgrades bought onto a fighter (phase 3), by page and group, read from each group's text: who may take one (a
# list line's `who`, by fighter key), the most of the group one fighter may have, whether the second and later cost
# double, whether they are bought only when he is recruited, and a price where the book gives none
UPGRADE_TERMS: dict[tuple[str, str], dict[str, Any]] = {
    # "Mutations may be bought for a Mutant or a Possessed warrior only when they are recruited ... one or more
    # mutations ... second and subsequent mutations bought for the same model cost double"
    ("cult-of-the-posessed", "Mutations"): {
        "who": {"fighters": ["the-possessed", "mutants"]},
        "later_double": True,
        "at_recruit": True,
    },
    # "Blessings of Nurgle may be bought for Tainted Ones only when they are recruited ... one or more Blessings ...
    # second and subsequent Blessings cost double"
    ("carnival-of-chaos", "Blessings of Nurgle"): {
        "who": {"fighters": ["tainted-ones"]},
        "later_double": True,
        "at_recruit": True,
    },
    # "A Hero may only have a single Sacred Marking and these may only be bought when you recruit the Hero"
    ("lizardmen", "Sacred markings"): {"who": {"heroes": True}, "max_per_fighter": 1, "at_recruit": True},
    # the Lustria Lizardmen PDF, p2: "A Hero may only have a single Sacred Marking and these may only be bought
    # when you recruit the Hero"
    ("lizardmen-lus", "Sacred Markings"): {"who": {"heroes": True}, "max_per_fighter": 1, "at_recruit": True},
    # no price in the book: "Upon being hired Seers choose their Mark"; the leader may choose one through the Eye of
    # the Gods; one Mark each ("their Mark"). No two models may have different Marks: its rule says so, unchecked
    ("marauders-of-chaos", "Mark of the Dark Gods"): {
        "who": {"fighters": ["marauder-chieftain", "seer"]},
        "max_per_fighter": 1,
        "cost": 0,
    },
    # the Blood Dragons PDF, p7: "A vampire may choose one or more of the following bloodline abilities at the
    # beginning of the game (when he is created). The first ability is at normal cost, every subsequent costs twice
    # ... Every time a gains a new skill, he may choose a bloodline ability instead of a skill at double cost", so
    # they are not bought only at recruitment and he has no most
    ("blood-dragons", "Bloodline Abilities"): {"who": {"fighters": ["vampire"]}, "later_double": True},
    # the Lothern Sea Patrol PDF, p3: "any High Elf Hero may purchase one and only one honour ... They may only
    # purchase one when first recruited"
    ("lothern-sea-patrol", "Honours"): {"who": {"heroes": True}, "max_per_fighter": 1, "at_recruit": True},
    # the Necrarchs PDF, p8: "a Nosferatu may purchase one permenant Necrolore ability. The costs shown are for the
    # first ability only. Subsequent abilities will cost double", bought in place of a rare-equipment search
    ("necrarchs", "Necrolore Abilities"): {"who": {"fighters": ["nosferatu"]}, "later_double": True},
    # the Silent Brotherhood PDF, p2: "Every hero may choose one modus operandi when they are hired ... A hero may
    # only have one such trait ... Heroes without a modus operandi may take this trait instead of choosing a skill on
    # an Advance", so one each and not only at recruitment
    ("silent-brotherhood", "Modus Operandi"): {"who": {"heroes": True}, "max_per_fighter": 1},
    # the Karak Azgal PDF, p51: "The vampire may take any of the Bloodline Abilities instead of searching for rare
    # equipment. The costs shown are for the first ability only. The second and subsequent abilities will cost double"
    ("strigoi", "Strigoi Vampire Abilities"): {"who": {"fighters": ["vampire"]}, "later_double": True},
    # the Karak Azgal PDF, p35: "Slayer heroes can have runic tatoos and scars added to their bodies ... Each Slayer
    # hero would roll for tattoo instead of searching for rare equipment ... No individual can have more than three
    # tattoos or scars"
    ("dwarf-slayers", "Scars and Tattoos"): {
        "who": {"fighters": ["giant-slayer", "troll-slayer"]},
        "max_per_fighter": 3,
    },
    # the Goblin Raiders PDF, p8: "Every goblin Big Boss and Boss may purchase a special 'Nitch' upon hiring. Each
    # may only purchase a single Nitch, no more"; the Shaman may buy Beastmasta only, which the group's text says
    ("goblin-raiders", "Speshul Nitches"): {"who": {"heroes": True}, "max_per_fighter": 1, "at_recruit": True},
    # the Athel Loren campaign PDF, p59: "Only heroes can buy runic tattoos ... No tattoo may be bought in
    # duplicates", and no tattoo costs double later, so Heroes only and no most each (one of each is the limit)
    ("dwarf-troll-slayers", "Runic Tattoos"): {"who": {"heroes": True}},
}
# One upgrade's own `who`, where its text narrows its group's: "(Saurus Only)", "(Skinks only)"
UPGRADE_WHO: dict[tuple[str, str], dict[str, Any]] = {
    ("lizardmen", "Oversized Jaws"): {"fighters": ["saurus-totem-warrior"]},
    ("lizardmen", "Poison Glands"): {"fighters": ["skink-priest", "skink-great-crests"]},
    ("lizardmen-lus", "Oversized Jaws"): {"fighters": ["saurus-totem-warrior"]},
    ("lizardmen-lus", "Poison Glands"): {"fighters": ["skink-priest", "skink-great-crests"]},
}
# Entries of an upgrade group that are no upgrade but a warband rule, by page: Poisoned Weapons lets Skink Heroes and
# Saurus buy Dark Venom and Black Lotus, and Skink henchmen Reptile Venom; nothing is bought onto a fighter
UPGRADES_AS_RULES: dict[str, frozenset[str]] = {"lizardmen": frozenset({"Poisoned Weapons"})}

# The tailored lists that sell the shared mutations (William, 5 Nov 2026: "having a tailored upgrade section is
# enough"), by page: each a group, what it sells (`family`: every priced shared special of that type, in the list's
# order, less `except`; or `names`), its terms (UPGRADE_TERMS' shape; none given: the page's own group's) and a note
# said with the group. Each upgrade links the shared special at its price; a page's own group of the name keeps its
# upgrades and takes the rest after them. Left out: the hired swords who may take a mutation (the Chaos Centaur, the
# Ungor Trapper: upgrades are for heroes, so a player adds one from Boons & Banes), the Clan Moulder Rat Ogre's
# mutation at hire (a henchman's) and the god families on the Marauders' Marks. `half`: each at half its price,
# rounded up as gold always is (William, 6 Nov 2026: "yes always round up in mordheim for gold"): 35 gc is 18.
# A list whose mutations come from a skill, not from recruiting, carries `from_skill` with the skill's name: they
# are left out of the hire dialog's Upgrades and stay in the store's, buyable at any time (William, 20 Nov 2026:
# "no mutations on hire for skill related mutations like the beastmen, it should only be for units that explicitly
# start with them").
MUTANT_SKILL = "With the Mutant skill."
TWISTKIN = "With the Twistkin skill, at half the listed price."
RULEBOOK_MUTATIONS = [
    "Daemon Soul",
    "Great Claw",
    "Cloven Hoofs",
    "Tentacle",
    "Blackblood",
    "Spines",
    "Scorpion Tail",
    "Extra Arm",
    "Hideous",
]
MUTATION_UPGRADES: dict[str, list[dict[str, Any]]] = {
    # the generic list's 15 (Mutiny in Marienburg's extended list of the Cult's) on the Cult's terms
    "cult-of-the-posessed": [{"group": "Mutations", "family": "Mutation"}],
    # its "Mutations" rule: "Any Hero may buy one of the following Mutations when you recruit them": Extra arm,
    # Tentacle, Great Claw, at the Cult's price
    "court-of-the-profane-pleasures": [
        {
            "group": "Mutations",
            "names": ["Extra Arm", "Tentacle", "Great Claw"],
            "terms": {"who": {"heroes": True}, "max_per_fighter": 1, "at_recruit": True},
        }
    ],
    # the Mutant skill, "The Beastman may buy one mutation", in every hero's special skills; no time or doubling is
    # stated
    "beastmen-raiders": [
        {
            "group": "Mutations",
            "family": "Mutation",
            "terms": {"who": {"fighters": ["beastmen-chieftain", "beastmen-shaman", "bestigors", "centigor"]}},
            "note": MUTANT_SKILL,
            "from_skill": "Mutant",
        }
    ],
    # the Marauders' mutant skill, "may buy one mutation ... Heroes with the Mark of Onogal may choose a Blessing of
    # Nurgle instead ... except the Mark of Nurgle", in every hero's special skills
    "marauders-of-chaos": [
        {
            "group": "Mutations",
            "family": "Mutation",
            "terms": {"who": {"fighters": ["marauder-chieftain", "seer", "champions", "condemned"]}},
            "note": MUTANT_SKILL,
            "from_skill": "Mutant",
        },
        {
            "group": "Blessings of Nurgle",
            "family": "Blessing of Nurgle",
            "except": ["Mark of Nurgle"],
            "terms": {"who": {"fighters": ["marauder-chieftain", "seer", "champions", "condemned"]}},
            "note": "Mark of Onogal heroes with the Mutant skill, instead of a mutation.",
            "from_skill": "Mutant",
        },
    ],
    # the Twistkin skill (Stormvermin only, PDF p4): "must buy a Mutation from the list in the Mordheim Rulebook (see
    # Possessed Warband) at half the listed cost", once, when he takes the skill
    "skaven-of-clan-moulder": [
        {
            "group": "Mutations",
            "names": RULEBOOK_MUTATIONS,
            "half": True,
            "terms": {"who": {"fighters": ["stormvermin"]}, "max_per_fighter": 1},
            "note": TWISTKIN,
            "from_skill": "Twistkin",
        }
    ],
    # the Fen Guard's Variation rule (PDF p1): one when hired, a new one on an advance's double, from the mutation
    # list "paid for as listed", each named for the tree (a henchman's is the player's to add)
    "fen-guard": [
        {
            "group": "Variations",
            "names": ["Tentacle", "Extra Arm", "Cloud of Flies", "Hulking Brute", "Spines", "Blackblood", "Beak"],
            "terms": {"who": {"heroes": True}},
            "note": "Vine (Tentacle), Branch (Extra Arm), Thick Leaves (Cloud of Flies), Dense Trunk (Hulking Brute), "
            "Thorns (Spines), Spores (Blackblood), Nesting Bird (Beak). One when hired, a new one on an advance's double.",
        }
    ],
    # the Lords of the Marsh PDF's Mutations (p1): "Any Fimir Hero may start the campaign with a single mutation from
    # the mutations in the Corrupted Characters chapter if they pay the appropriate cost"
    "lords-of-the-marsh": [
        {
            "group": "Mutations",
            "family": "Mutation",
            "terms": {"who": {"heroes": True}, "max_per_fighter": 1, "at_recruit": True},
            "note": "A Fimir Hero may start the campaign with one.",
        }
    ],
    # the Shallows Beasts PDF's Aquatic Mutants (p1): "Any Hero may start the campaign with a single mutation from the
    # following ... blackblood, great claw, tentacle, prehensile tail, beak, electrical touch, mer-creature, suckers, or
    # eye stalks (counts as hideous)"
    "shallows-beasts": [
        {
            "group": "Aquatic Mutants",
            "names": [
                "Blackblood",
                "Great Claw",
                "Tentacle",
                "Prehensile Tail",
                "Beak",
                "Electrical Touch",
                "Mer-creature",
                "Suckers",
                "Hideous",
            ],
            "terms": {"who": {"heroes": True}, "max_per_fighter": 1, "at_recruit": True},
            "note": "A Hero may start the campaign with one. Eye stalks count as Hideous.",
        }
    ],
    # the Underworld Alliance PDF's Warpstone for Breakfast (p1): "Any Hero may start the campaign with a single
    # mutation (leaders may start with two) ... Poisonous Bite, Extra Arm, Hulking Brute, Regeneration, Suckers, Elastic
    # Arms, Vestigial Twin, Cloud of flies", and one instead of a skill on an advance's double; Elastic Arms is read as
    # our Elastic Limbs
    "underworld-alliance": [
        {
            "group": "Warpstone for Breakfast",
            "names": [
                "Poisonous Bite",
                "Extra Arm",
                "Hulking Brute",
                "Regeneration",
                "Suckers",
                "Elastic Limbs",
                "Vestigial Twin",
                "Cloud of Flies",
            ],
            "terms": {"who": {"heroes": True}},
            "note": "A Hero may start the campaign with one, a leader two, and may buy one on an advance's double.",
        }
    ],
}

# Most warriors where the book gives none; their starting gold reads as 500 gc
SIZES: dict[str, int] = {
    "dwarf-rangers": 12,
    "forest-goblins": 20,
    "cursed-cavalcade": 15,
    "gunnery-school-of-nuln": 15,
}

# Titles for the warband rules with none, by page and the rule's place in it (the Tilean ones take their variant's
# name)
RULE_TITLES: dict[tuple[str, int], str] = {
    ("bretonnian", 0): "Blessing of the Lady",
    ("mootlanders", 0): "Weak and Puny",
    ("outlaws-of-stirwood-forest", 0): "Bowmen",
}

# A rule two fighters of one page share, worded on the page for one of them. One special is seeded per name and
# type, so the second holds the first's wording (templates.py `_specials_once`) and reads wrong on him. William,
# 13 Nov 2026, of the Mordheimers' Fanatics' Fanatical, which stays its own rule beside the shared Hardened ("We can
# keep fanatical as an alternative as it has a different flavour, can make it more general though if not worded well
# for those 2"): word it for both. By page and rule name.
# The same first-wins wording reached 30 more rules: 25 of them are one rule for every holder and are worded
# here, the number, table, skill or test each names kept word for word; where a page had already split one of
# them in two over a change of subject (the Forest Goblins' Red Toof Goblin, the Tomb Guardians' Skeleton
# Warrior and Tomb Guardian) one wording folds them back into one row. The other five are pages where another
# holder's wording of the same rule says more and is kept apart (the Fighting Ape's Animal, the Rat Ogre's
# Experience, the Tomb Guard's Undead, the Slayers' Doomed, the Forest Goblin's Animosity): a page wording
# would wipe what his says, so they are left for William, with the list in .pdf-sources/work.
GENERAL_RULE_WORDINGS: dict[tuple[str, str], str] = {
    # the page's "Dwarf Runes" text after its fighters, which his rule pointed to (William, 27 Nov 2026)
    ("dwarf-rangers", "Inscribe Runes"): (
        "A Runesmith knows one minor rune, rolled at random when the warband is first created. Before each game he may "
        "try to inscribe it on an item one of the warband's warriors carries: roll 2D6, and on a score equal to or more "
        "than the rune's difficulty the item gains its bonus for that game. On a 2 he fumbles and the item is destroyed "
        "and struck from the warrior's equipment, though it may be replaced before the game if the warband has the gold; "
        "any other failure gives no bonus. When he rolls a skill on the Hero Advance table he may learn a new rune "
        "instead, as a spellcaster learns a new spell."
    ),
    ("mordheimers-fanatics", "Fanatical"): "The model is immune to fear.",
    ("arabyan-theives", "Known thief"): "The model counts as a known thief.",
    ("bretonnian", "Knights Virtue"): (
        "The model is a chivalrous warrior who is superior to ordinary warriors. He will never panic and break from "
        "combat and so does not have to pass a Leadership test for being all alone."
    ),
    ("bretonnian-chapel-guard", "Knight"): (
        "The model has the following rules from above apply to him; Chivalry, Lord’s Boon and Virtue of Purity."
    ),
    ("bretonnian-chapel-guard", "Low Caste"): (
        "The model is a peasant, and while he is not stupid, there is a glass ceiling to what he can attain in "
        "Bretonnian society. Low Caste henchmen learn experience and advance as normal, but reroll any results of "
        '"The Lad\'s Got Talent", and may never become heroes.'
    ),
    ("bretonnian-grail-companions", "Virtuous"): (
        "When the model gains a skill he may roll on the Knight Virtues table instead of choosing a skill, "
        "re-rolling a virtue he already has."
    ),
    ("call-of-the-night-haint", "No Brain"): "The model gains no experience.",
    ("carnival-of-chaos", "Daemonic Instability"): (
        "The model is bound to the world by Dark Sorcery that is highly volatile and unstable. If taken out of "
        "action it is banished and effectively destroyed on a D6 roll of 1-3 (do not roll for injury). In addition, "
        "if the warband routs then every model with this rule in the warband must take an immediate Leadership "
        "test. If this test is failed, then the model counts as destroyed."
    ),
    ("fen-guard", "Hard to Kill"): (
        "The model is taken out of action only on a 6 on the Injury chart: 1-2 knocked down, 3-5 stunned, 6 out of "
        "action. Not against fire attacks."
    ),
    ("forest-goblins", "Animosity"): "The model is subject to the rules for Animosity.",
    ("forest-goblins-lus", "Animosity"): "The model is subject to animosity.",
    ("ghost-pirates", "No Brain"): "The model never gains experience.",
    ("goblin-raiders", "Animosity"): "The model is subject to animosity.",
    ("necrarchs-the-soul-stealers", "No Brain"): "The model gains no experience.",
    ("savage-orcs-kaz", "Animosity"): "The model is subject to animosity.",
    ("skaven-of-clan-mors", "Experience"): "The model gains no experience.",
    ("slayer-pirates", "Skittish"): (
        "The model does not have the Death Wish skill and suffers psychology as normal. When he gains That Lad's "
        "Got Talent, he must learn Death Wish instead of rolling on the Hero advance table, even if Special is not "
        "one of his two skill lists."
    ),
    ("strigoi", "Animals"): "The model is an animal and gains no experience.",
    ("strigoi", "Flyers"): (
        "The model ignores terrain when it moves and may charge any model it can see, whatever its height and "
        "whoever would intercept."
    ),
    ("the-fallen", "Eaters of Flesh"): (
        "When the model takes a living enemy out of action and is in base contact with no enemy model, he takes a "
        "Leadership test. Failed, he starts eating the body and may do nothing for D3 turns. He takes his turns as "
        "normal once those turns are up, or as soon as he is hit by an attack."
    ),
    ("the-innocents", "Animals"): "The model gains no experience and uses no equipment.",
    ("the-restless-dead", "No Brain"): "The model never gains experience.",
    ("tomb-guardians", "Undead"): "The model is undead and follows all rules for the Undead.",
    ("vampire-hunters-of-sylvania", "Stake the Vampire!"): (
        "The model hates Vampires. He must always move towards a Vampire he can see, unless he can shoot, when he "
        "may choose."
    ),
    ("wood-elves-the-asrai-way-farers", "Animal"): "The model is an animal and gains no experience.",
    ("wood-elves-the-asrai-way-farers", "Beast Companion"): (
        "The model may only be included while the warband holds a Wild Hunter."
    ),
}

# mordheimer's fighter races to ours (None: no race; the creatures that gain no XP come in with none)
RACES: dict[str, str | None] = {
    "human": "Human",
    "elf": "Elf",
    "dwarf": "Dwarf",
    "black dwarf": "Dwarf",
    "ogre": "Ogre",
    "halfling": "Halfling",
    "possessed": "Possessed",
    "ghoul": "Ghoul",
    "saurus": "Saurus",
    "skink": "Skink",
    "goblin": "Goblin",
    "orc": "Orc",
    "black orc": "Black Orc",
    "hobgoblin": "Hobgoblin",
    "marauder of chaos": "Marauder of Chaos",
    "ungor": "Ungor",
    "centigor": "Centigor",
    "other beastmen": "Other Beastmen",
    "beastman": "Other Beastmen",
    "wulfen": "Werecreature",
    "liche priest": "Liche Priest & Acolyte",
    "acolyte": "Liche Priest & Acolyte",
    "liche": "Liche",
    "grave guard": "Grave Guard",
    "tomb lord": "Tomb Lord",
    "tomb guard": "Undead",
    "tomb guardian": "Undead",
    "mummy": "Human",
    "mutant": None,
    "undead": "Undead",
    "skaven": "Skaven",
    "bull centaur": "Bull Centaur",
    "vampire": "Vampire",  # the PDFs' (the Strigoi Vampire, the Masters of Horror's Thrall); no snapshot page's
}
# Fighters mordheimer gives no race, settled (William, 4 Nov 2026: take recommendations): the Beastmen's Minotaur
# takes our Minotaur; the Cursed Cavalcade's fighters stay raceless. The review (William, 5 Nov 2026: W10): the
# Carnival's Brute ("what were once men") and Tainted One (the warband's "mortal members"), "mutant" to mordheimer,
# are Human, as the Cult's Mutants are; the Lizardmen's Kroxigor ("race": "kroxigor") takes our Kroxigor
RACES_BY_FIGHTER: dict[tuple[str, str], str] = {
    ("beastmen-raiders", "Minotaur"): "Minotaur",
    ("carnival-of-chaos", "Brute"): "Human",
    ("carnival-of-chaos", "Tainted One"): "Human",
    ("lizardmen", "Kroxigor"): "Kroxigor",
    ("lizardmen-lus", "Kroxigor"): "Kroxigor",
    # the Grail Companions PDF's Grail Knight maximum (p2); its Companions' is our Human
    ("bretonnian-grail-companions", "Grail Knight"): "Grail Knight",
    # the Necrarchs PDF's Necrarch Vampire maximum (p10), unlike our Vampire's; its Thrall is our Vampire
    ("necrarchs-the-soul-stealers", "Necrarch Vampire"): "Necrarch Vampire",
    # the Brood of Ghurash PDF's Troll maximum (p1); a troll is a creature, so each of its trolls is named here
    ("the-brood-of-ghurash", "Broodmother"): "Troll",
    ("the-brood-of-ghurash", "Firstborn"): "Troll",
    ("the-brood-of-ghurash", "Youth"): "Troll",
    ("the-brood-of-ghurash", "Child"): "Troll",
    ("the-brood-of-ghurash", "Newborn"): "Troll",
    # the Necromancer PDF's Skeleton maximum (p3), the only one printed for a skeleton; we had no Skeleton race
    ("necromancer", "Skeleton"): "Skeleton",
    # the Lahmian PDF prints no maximum for its Skeletons (p3), so they take the Necromancer PDF's Skeleton
    ("lahmian", "Skeleton"): "Skeleton",
}
# A warband's own maximum is a race of its own, and the Undead warband's Vampire is our Vampire
RACES_BY_PAGE: dict[tuple[str, str], str] = {
    ("skaven-pestilens", "skaven"): "Skaven (Clan Pestilens)",
    ("black-dwarfs", "bull centaur"): "Bull Centaur (Black Dwarfs)",
    ("the-sons-of-hashut", "bull centaur"): "Bull Centaur (Sons of Hashut)",
    ("undead", "undead"): "Vampire",
    ("halflings", "ogre"): "Ogre (Halflings)",  # the Halflings PDF's Ogre maximum (p1), unlike our Ogre's
    ("druchii", "elf"): "Elf (Druchii)",  # the Druchii PDF's maximum (p2): T3, our Elf's T4
    ("masters-of-horror", "wulfen"): "Werecreature (Masters of Horror)",  # the Wolfman's maximum (p1)
    ("ogre-hunting-party", "ogre"): "Ogre (Ogre Hunting Party)",  # its PDF's Ogre maximum (p1): BS4, I4
    ("ogre-hunting-party", "gnoblar"): "Gnoblar",  # its Gnoblar maximum (p1); we had no Gnoblar race
    ("snotlings", "snotling"): "Snotling",  # the Snotlings PDF's Snot maximum (p2); we had no Snotling race
    ("fen-guard", "dryad"): "Dryad",  # the Fen Guard PDF's Dryad maximum (p1); we had no Dryad race
    ("fen-guard", "treekin"): "Treekin",  # its Treekin maximum (p1)
    # the Night Haint PDF's Wraith and Spirit maximums (p1), the Cairn Wraith's and the other spirits'; we had neither
    ("call-of-the-night-haint", "wraith"): "Wraith",
    ("call-of-the-night-haint", "spirit"): "Spirit",
    ("lords-of-the-marsh", "fimir"): "Fimir",  # the Lords of the Marsh PDF's Fimir maximum (p2); we had no Fimir
    ("underworld-alliance", "gnoblar"): "Gnoblar",  # its Boglars, Gnoblar kin, with no maximum printed (p4)
    # the Corsairs' dark elves take the Druchii PDF's dark elf maximum; their own PDF prints none (p1)
    ("dark-elf-corsairs", "elf"): "Elf (Druchii)",
    # the Mousillon Clan Pestilens PDF prints no maximum (p5), so its Skaven take the Clan's, as the 1b warband does
    ("skaven-of-clan-pestilens-mou", "skaven"): "Skaven (Clan Pestilens)",
    ("necrarchs", "spirit"): "Spirit",  # the Necrarchs PDF's Banshee (p5), with no maximum printed
    ("wood-elves-of-arden", "spirit"): "Spirit",  # its Ivy Ferret, a woodland spirit (p5), with none printed
    # the Lustria Forest Goblins PDF's own maximum (p2): WS3, W2, A3, unlike our Goblin's
    ("forest-goblins-lus", "goblin"): "Goblin (Lustria)",
    # the Hobgoblin Horde PDF's own maximum (p1): WS6, BS6, A4, unlike the Khemri Hobgoblins'
    ("hobgoblin-horde", "hobgoblin"): "Hobgoblin (Hobgoblin Horde)",
    # its Wood Spirit (p7), with no maximum printed
    ("wood-elves-the-asrai-way-farers", "spirit"): "Spirit",
    # the Werewolf Hunting Pack PDF's two maxima (p2); neither is our Werecreature's
    ("werewolf-hunting-pack", "werewolf"): "Werewolf",
    ("werewolf-hunting-pack", "wulfmaeg"): "Wulfmaeg",
}
CREATURES = frozenset(
    {
        "animal",
        "bear",
        "chaos hound",
        "chaos spawn",
        "cold one beasthound",
        "construct",
        "daemon",
        "giant rat",
        "giant spider",
        "hawk",
        "kroxigor",
        "monkey",
        "rat ogre",
        "sabretusk",
        "scorpion",
        "skeleton",
        "snotling",
        "squig",
        "stone golem",
        "tomb scorpion",
        "troll",
        "warhound",
        "wolf",
    }
)

# Casters magic.json gives no lore, settled (William): page, fighter -> lore
CASTERS: dict[tuple[str, str], str] = {
    ("court-of-the-profane-pleasures", "Slaaneshi Priest of Obscene"): "Chaos Rituals",
    ("merchant-caravans", "Magician"): "Lesser Magic",
    # the Nehekhara page prints the scrolls again, and not the same: Neferre's is difficulty 8 and Merneptah's
    # 6 at 12" for 1D6 hits, with the opposite tail. Two lores (William, 13 Nov 2026: "Yes 2 lores seems best");
    # the Tomb Guardians' printing is the earlier, so it keeps the true name.
    ("tomb-guardians-old", "Liche Priest"): "Mortuary Cult Scrolls (Nehekhara Tomb Guards)",
    # "he would start a campaign knowing one of the Prayers of Sigmar" (William, 27 Nov 2026: a Priest, yes)
    ("outlaws-of-stirwood-forest", "Cleric"): "Prayers of Sigmar",
    # "He knows one of the following minor runes": the six on the D6 the page prints after its fighters (William,
    # 27 Nov 2026), a lore of their own, not the Nemesis Crown's Runes; no caster rule (LORE_ONLY)
    ("dwarf-rangers", "Runesmith"): "Minor Runes (Dwarf Rangers)",
}
# A caster rule of another name that says only what ours does, that he starts with one spell or prayer at random from
# his list (William, 27 Nov 2026: "For a general caster in a warband or a simple hired sword they will always start
# with one at random, just call it a spell or prayer depending and can therefore keep the general rule"): page,
# fighter, rule -> our Wizard or Priest, by his lores. One named Wizard or Priest is ours unless shared-specials.json
# keeps it apart ("Wizard (Liche)": two spells); one that says more under its own name stays his (the Funerary Rites
# a Priest of Morr chooses, the Drowned Dead Surgeon's Bloated for zombies, the Mutant-Priest's Marks of Manann).
GENERAL_CASTER_RULES: frozenset[tuple[str, str, str]] = frozenset(
    {
        ("bretonnian-chapel-guard", "Damsel", "Prayercaster"),
        ("cult-of-the-posessed", "Magister", "Magic User"),
        ("horned-hunters", "Priest of Taal", "Prayers"),
        ("ostlander", "Priest of Taal", "Prayers"),
        ("sisters-of-sigmar", "Sigmarite Matriarch", "Prayers of Sigmar"),
        ("skaven-eshin", "Eshin Sorcerer", "Magic User"),
        ("skaven-pestilens", "Pestilens Sorcerer", "Spellcaster"),
        ("the-sons-of-hashut", "Apprentice Sorcerer", "Rituals of Chaos"),
        ("witch-hunters", "Warrior-Priest", "Prayers"),
        ("order-of-the-mare", "Dame of the Mare", "Prayers"),
        ("protectorate-of-sigmar", "Warrior Priest", "Prayers of Sigmar"),
        ("vampire-hunters-of-sylvania", "Priest of Morr", "Funerary Rites"),  # "starts with one ... rolled at random"
    }
)
# Casters whose own rules say they are no wizard or priest: page, fighter. He casts from his lore, which gives him his
# first pick, but takes no caster rule (William, 27 Nov 2026, of the Grudgebearers' Runesmith, "no wizard", and the
# Mazzalupo Wandering knight, who "does not count as a wizard": "no caster rule, their lore only").
LORE_ONLY: frozenset[tuple[str, str]] = frozenset(
    {
        ("dwarf-grudgebearers", "Runesmith"),
        ("mazzalupo", "Wandering knight"),
        ("dwarf-rangers", "Runesmith"),  # inscribes runes, and stays no caster (William, 27 Nov 2026)
    }
)
MAGIC_WARBANDS: dict[str, str] = {"Ostlanders": "ostlander"}  # magic.json's warband names that aren't a page's
LORES: dict[str, str] = {  # magic.json's lore names that differ from our spells' lores by more than punctuation
    "Charms & Hexes": "Charms and Hexes",
    "Lizardman Magic": "Lizardmen Magic",
    "Necromancy (The Restless Dead)": "Necromancy (Restless Dead)",
}
# The Special tick names the warband's skill group (out/skill-groups.json), per hero where the book splits them (the
# brief's table). The report checks each name is a group whose learners include the template's types.
CORE_SKILLS = (
    ("combat", "Combat"),
    ("shooting", "Shooting"),
    ("academic", "Academic"),
    ("strength", "Strength"),
    ("speed", "Speed"),
)
SPECIAL_GROUPS: dict[str, list[str]] = {
    "arabian-tomb-raiders": ["Tomb Robbers"],
    "battle-monks-of-cathay": ["Battle Monks of Cathay"],
    "beastmen-raiders": ["Beastmen Raiders"],
    "black-orcs": ["Orcs"],
    "orc-mob": ["Orcs"],
    "bretonnian": ["Bretonnian Knights"],
    "bretonnian-chapel-guard": ["Bretonnian Chapel Guard"],
    "hochland-bandits": ["Hochland Bandits"],
    "maneaters": ["Ogres"],
    "marauders-of-chaos": ["Marauders of Chaos"],
    "norse": ["Norse"],
    "sisters-of-sigmar": ["Sisters of Sigmar"],
    "the-restless-dead": ["Restless Dead Lich and Necromancer"],
    "black-dwarfs": ["Black Dwarfs"],
    "the-sons-of-hashut": ["Sons of Hashut"],
    "dark-elves": ["Dark Elf"],
    "dwarf-treasure-hunters": ["Dwarves"],
    "dwarf-rangers": ["Dwarf Rangers"],
    "pit-fighters": ["Pit Fighters"],
    "pit-fighters-old": ["Pit Fighters"],
    "horned-hunters": ["Horned Hunters"],
    "lizardmen": ["Skink"],
    "night-goblins-web": ["Night Goblins"],
    "night-goblins": ["Night Goblins (MIC)"],  # night-goblins-mic's, as skill groups named it
    "ostlander": ["Ostlanders"],
    "pirates": ["Pirates"],  # Pirates (TBMF) is folded into it (William, 27 Nov 2026)
    "shadow-warriors": ["Shadow Warriors"],
    "skaven-eshin": ["Skaven"],
    "skaven-pestilens": ["Skaven Clan Pestilens"],
    "amazons-lustria": ["Amazons"],  # one group for both Amazons types (skill groups, phase 1a)
    "merchant-caravans": ["Merchant Caravans"],
    "cursed-cavalcade": ["Cursed Cavalcade"],
}
SPECIAL_GROUPS_BY_FIGHTER: dict[tuple[str, str], list[str]] = {
    ("dwarf-treasure-hunters", "Dwarf Troll Slayer"): ["Dwarf Troll Slayers"],
    ("dwarf-rangers", "Dwarf Troll Slayers"): ["Dwarf Troll Slayers"],
    ("pit-fighters", "Dwarf Troll Slayer"): ["Dwarf Troll Slayers"],
    ("pit-fighters-old", "Dwarf Troll Slayer"): ["Dwarf Troll Slayers"],
    ("lizardmen", "Saurus Totem Warrior"): ["Saurus"],
}
SPECIAL_ADDED: dict[str, list[str]] = {"black-dwarfs": ["Bull Centaur"]}  # mordheimer leaves its tick off
# A Special tick for a skill list that holds nothing, taken off: page, fighter -> why. William, 27 Nov 2026, of the
# Forest Goblins' Braves: "If useless untick but check we aren't missing any data". Their list held only Animosity,
# now the warband rule Losing Animosity, and neither mordheimer's page nor the Nemesis Crown book's Forest Goblin Skill
# Table prints another special skill.
SPECIAL_UNTICKED: dict[tuple[str, str], str] = {
    ("forest-goblins", "Braves"): "their only special skill, Animosity, is the warband rule Losing Animosity",
}
# A warband rule a page's skill list printed as a skill: page -> (title, text), after its own rules. William, 27 Nov
# 2026, of the Forest Goblins' Animosity, the only skill of their list, which a Brave "learned" in place of a skill to
# lose his animosity: a warband rule, so the Braves' Special tick names no group.
WARBAND_RULES_ADDED: dict[str, list[tuple[str, str]]] = {
    "forest-goblins": [
        (
            "Losing Animosity",
            "A Brave may choose to lose his animosity instead of choosing a skill, should he earn one.",
        )
    ],
}

# The shared specials a fighter holds that his page leaves off (William, 25 Nov 2026: the beasts lacking the one Animal
# rule; not the Rat Ogres): page, fighter key -> shared special names. A page or fighter we no longer have stops the
# build.
# A fighter's own rule his page prints apart from him: page, fighter key -> (name, text). William, 27 Nov 2026, of the
# Dwarf Rangers' Runesmith: The Jealousy of Runes, under the page's minor runes, is his rule.
OWN_RULES_ADDED: dict[tuple[str, str], list[tuple[str, str]]] = {
    ("dwarf-rangers", "runesmith"): [
        (
            "The Jealousy of Runes",
            "A rune's bonus is not cumulative with a magical bonus from another item: a warrior with a Rune of Stone on "
            "his shield gains nothing more from a second armour rune, or from magic armour, that adds to his armour "
            "save.",
        )
    ],
}
ANIMAL = "Animal"
RULES_ADDED: dict[tuple[str, str], list[str]] = {
    ("skaven-eshin", "giant-rats"): [ANIMAL],
    ("skaven-of-clan-moulder", "giant-rats"): [ANIMAL],
    ("skaven-of-clan-moulder", "wolf-rats"): [ANIMAL],
    ("skaven-pestilens", "giant-rats"): [ANIMAL],
    ("skaven-of-clan-skryre-rel", "giant-rat"): [ANIMAL],
    ("undead", "dire-wolves"): [ANIMAL],
    ("slavers", "hound"): [ANIMAL],
    ("the-fallen", "wild-dog"): [ANIMAL],
    ("underworld-alliance", "sewer-squigs"): [ANIMAL],
    ("pirates-of-the-cathayan-sea", "floordog"): [ANIMAL],
    ("forest-goblins", "gigantic-spider"): [ANIMAL],
    ("forest-goblins-lus", "gigantic-spider"): [ANIMAL],
}

# A fighter put right where his page has him wrong (William, 1 Dec 2026, answering the data check of 30 Nov 2026):
# page, fighter key -> the fields set on him. `is_leader`, `max_count` and `race` (None: no race) replace his own,
# `stats` replaces the stats it names, and `large` makes him Large with our Large rule. A page or fighter we no longer
# have stops the build.
_NO_RACE = (
    'William, 1 Dec 2026: "Boats shouldnt have a race remove that. And yes best to remove their races if over as '
    "clearly incorrect\": his stats are above his race's maximum"
)
_LARGE = 'William, 1 Dec 2026: "Yes to first 2 points, leave vehicles": as Large as the Trolls and golems elsewhere'
FIGHTER_FIXES: dict[tuple[str, str], dict[str, Any]] = {
    # his own rule and the warband rule Merchant say "A Merchant is always the warband's leader"
    ("merchant-caravans", "merchant"): {"is_leader": True, "why": "William, 1 Dec 2026: mark the Merchant leader"},
    ("court-of-the-profane-pleasures", "slaaneshi-whipmaster"): {
        "is_leader": True,
        "why": 'William, 1 Dec 2026: "mark the first hero as leader and leave it at that"',
    },
    ("the-restless-dead", "liche"): {"is_leader": True, "why": "William, 1 Dec 2026: the Liche is the leader"},
    # the PDF prints W4, "as printed"; every other Cursed Dwarf hero is W1 and the Dwarf maximum W3
    ("cursed-dwarves", "cursed-dwarf-priest"): {"stats": {"wounds": 1}, "why": "William, 1 Dec 2026: W4 is W1"},
    # the PDF prints no maximum: six heroes less the Khan and the Magi
    ("hobgoblins", "loot-boy"): {"max_count": 4, "why": "William, 1 Dec 2026: the Loot Boy is 0-4"},
    ("drowned-dead", "jolly-boat"): {"race": None, "why": _NO_RACE},
    ("call-of-the-night-haint", "mourngul"): {"race": None, "why": _NO_RACE},
    ("call-of-the-night-haint", "poltergeists"): {"race": None, "why": _NO_RACE},
    ("masters-of-horror", "flesh-construct"): {"race": None, "why": _NO_RACE},
    ("necrarchs", "banshee"): {"race": None, "why": _NO_RACE},
    ("necrarchs", "wight"): {"race": None, "why": _NO_RACE},
    ("the-fallen", "revenant"): {"race": None, "why": _NO_RACE},
    ("strigoi", "charnel-guard"): {"race": None, "why": _NO_RACE},
    ("goblin-raiders", "big-boss"): {"race": None, "why": _NO_RACE},
    ("wood-elves-the-asrai-way-farers", "wood-spirit"): {"race": None, "large": True, "why": f"{_NO_RACE}; {_LARGE}"},
    ("goblin-raiders", "stone-troll"): {"large": True, "why": _LARGE},
    ("night-goblins-kaz", "troll"): {"large": True, "why": _LARGE},
    ("necromancer", "undead-golem"): {"large": True, "why": _LARGE},
}

# The Pit Fighters (William, question 28): two warband notes give the styles; four plain lists at usual prices
PIT_FIGHTERS = "pit-fighters"
STYLE_NOTES = (
    ("pit-fighter-equipment-list", "Pit Fighter fighting styles"),
    ("pursuer-equipment-list", "Pursuer fighting styles"),
)
STYLES_AFTER = "Weapons & Armour"  # the notes follow the rule that introduces the styles
PIT_FIGHTER_LISTS: list[dict[str, object]] = [
    {
        "key": "pit-fighter",
        "name": "Pit fighter",
        "fighters": ["Pit King", "Pit Veteran", "Pit Fighter"],
        "lines": [
            ("dagger", "1st free"),
            ("axe", 5),
            ("shield", 5),
            ("helmet", 10),
            ("sword", 10),
            ("spiked gauntlet", 15),
            ("flail", 15),
            ("double-handed weapon", 15),
            ("light armour", 20),
        ],
    },
    {
        "key": "pursuer",
        "name": "Pursuer",
        "fighters": ["Pursuer"],
        "lines": [
            ("dagger", "1st free"),
            ("javelins", 5),
            ("net", 5),
            ("buckler", 5),
            ("helmet", 10),
            ("sword", 10),
            ("spear", 10),
            ("trident", 15),
        ],
    },
    {
        "key": "ogre",
        "name": "Ogre",
        "fighters": ["Ogre Pit Fighter"],
        "lines": [
            ("dagger", "1st free"),
            ("mace", 3),
            ("hammer", 3),
            ("axe", 5),
            ("sword", 10),
            ("helmet", 10),
            ("flail", 15),
            ("spiked gauntlet", 15),
            ("light armour", 20),
        ],
    },
    {
        "key": "troll-slayer",
        "name": "Troll Slayer",
        "fighters": ["Dwarf Troll Slayer"],
        "lines": [
            ("dagger", "1st free"),
            ("mace", 3),
            ("hammer", 3),
            ("axe", 5),
            ("sword", 10),
            ("dwarf axe", 15),
            ("flail", 15),
            ("spiked gauntlet", 15),
            ("gromril weapon", "3 × price"),
        ],
    },
]

# A list line that names an item of ours by its alias links that item (William, 27 Nov 2026, the items audit's
# question 11: A, "each list links the item it names"): (page, the line's alias) -> our item. The Maneaters' "axe"
# printed Cleaver is our Cleaver, and the Araby Smugglers' Axe (Katar) our Katar
LINE_ITEMS: dict[tuple[str, str], str] = {
    ("maneaters", "Cleaver"): "Cleaver",
    ("araby-smugglers", "Axe (Katar)"): "Katar",
}

# Special equipment named apart from our item ("Firepots" is our "Firepots Miragliano")
SPECIAL_EQUIPMENT_ITEMS: dict[tuple[str, str], str] = {("lustrian-reavers", "Firepots"): "Firepots Miragliano"}

# What the book says that the data can't hold yet: listed in the report until William settles each
NOT_APPLIED = [
    "Applied as data: Reikland's Marksmen BS +1, Middenheim's Mercenary Captain and Champions S +1 (S4), Remas'"
    " Captain, Champions and Youngbloods Ld +1, Marienburg's 600 gc, the Hung's 12 warriors and the Kurgan's"
    " any number of warhounds; the Ostermarkers' rules are for their type.",
    "Applied as data (phase 3): Marienburg's and the Norse' +1 and the Kurgan's -1 to find rare items (not for Great"
    " Axes and Barbed Whips), where the store's rare search starts its bonus; the Kurgan's 10 gc bows on the heroes'"
    " and henchmen's lists and the Hung's 40 gc warhorses on the heroes' list, for that variant only; Ride [Animal]"
    " for every Hung hero.",
    "Not applied (rules the data can't hold): Trantio's extra 100 gc in a one-off game and 20% in a Lustrian"
    " campaign (it depends on the campaign), Miragliano's +1 to hit with crossbows (heroes) and missiles (Marksmen),"
    " Remas' rout re-roll against Dark Elves, a Hung henchman who becomes a hero getting Ride Warhorse, and the"
    " Ostermarker captain's starting wardog.",
    "Mercenaries: the Ostermarkers pick one of the three cities' skill tables.",
]
