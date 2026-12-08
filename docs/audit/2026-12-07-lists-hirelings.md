# Data audit: warband lists, hired swords, dramatis personae, bestiary (7 Dec 2026)

William asked (7 Dec 2026) for "items/skills/list issues with data that we are missing or clearly wrong when checked
against their source". This pass covered the warband lists (templates), hired swords, dramatis personae and the
bestiary. Items, skills, skill groups and spells were audited separately (`audit/items`).

**How it was checked.** Throwaway scripts compared the import's output and the seed data against their sources:

- `out/warband-templates.json` against mordheimer's snapshot (`sources/testwarbands-2026-10-31/`) and the PDF drafts
  (`sources/pdf-warbands/`): every page has its template; starting gold, most warriors, every fighter's cost, counts,
  group size, starting XP, profile, skill groups, experience and lists; every list's lines and prices; every rule of
  the page kept (as a rule, a shared special, our Wizard or Priest, or a skill he starts with); what a line's "only"
  note restricts (`who`, `warband_max`).
- The PDF drafts' profiles against the PDFs' own text (`.pdf-sources/`, the text layer and OCR), every fighter's nine
  stats in order.
- `apps/hirelings/data/hired-swords.json` against `mordheimer-hired-swords.json` (profiles, fees, skill access, rules,
  special skills, kit) and, for the hired swords mordheimer lacks, against their PDFs (profiles, fees, skill lines).
- `out/dramatis-personae.json` against `mordheimer-dramatis-personae.json` (profiles, fees) and the persona PDFs.
- `apps/bestiary/data/*.json` against the animals in `mordheimer-items.json` (profiles, price, rarity) and the PDFs.
- All rule text for markup left over, broken encodings and doubled words.

The import comes out of this well: the templates match the snapshot fighter for fighter (the differences are William's
recorded answers, the mace/hammer lines folded into one item, and the Pit Fighters' rewritten lists), the PDF drafts'
profiles match their PDFs wherever the PDF has a text layer, and the fees, ratings and who-may-hire match mordheimer
for all 72 of its hired swords and 30 personae.

## Fixed

In the import (so `out/` and a fresh `seed_all` come out right):

- **A fighter's later profiles were dropped** (2 fighters). The Carnival of Chaos Plague Cart lost its Wheel, Horse
  and Guardian profiles; the Court's Slaaneshi Devout its Male and Female Form. They are now a rule of the fighter's
  own, "<Fighter> profiles", one line each, as a persona's mount is kept (`template_fighters.other_profiles`).
- **"2d6" written in lower case** (1 fighter): the Night Goblins (web) Cave Squig's movement reads "2D6" as every
  other page's does (`template_fighters.profile`).
- **The Truthsayer's Staff of Light** read "a single enemy spell spell per turn" (mordheimer's slip;
  `personae.SLIPS`).

In the seed data:

- **Written stats kept as the book prints them** (5): Chaos Centaur A "1(2)", Cursed Hillman T "3*", Imperial
  Tactician M "4(3)" (mordheimer; the Tactician's plate armour is -1 M), Eeza Ugezod A "3(4)" (Karak Azgal PDF),
  Giant Spider S "3(4)" (mordheimer, as the Wolf Rat Mount already is).
- **A rule left out** (1): the Clan Skryre Rat Ogre's Warpfire Thrower gains its Jet of Flame (mordheimer).
- **Companions' and forms' profiles left out** (3), worded as William's rule for a persona's mount (1 Dec 2026: "just
  add to description with a line saying they will need to add it"): the Cursed Hillman's wolf form (in his
  Lycanthrope rule), the Halfling Knight's Hound and the Wolf Priest of Ulric's Wolf (mordheimer).
- **Skill lists their sources name** (4 hired swords):
  - Dwarf Pathfinder gains Dwarf Rangers. Nemesis Crown: "Combat, Shooting, or Dwarf (see 'Dwarf Special Skills' in
    the rules for the Dwarf Runic Ranger Warband)".
  - Sister of Sigmar gains Sisters of Sigmar. MiM Specialists: "may choose from the special skill list instead of
    normal skills".
  - Bog Hunter and Maiden Guide gain Academic. "In addition, he may learn the Academic skills Streetwise and Haggle";
    "she may learn the Academic skill Wyrdstone Hunter". This follows how the Mule Skinner's identical line is
    already held. See the judgment calls below.

Tests: `catalogue_import/tests/test_lists_audit.py`.

## For William

Still open from the 30 Nov data check (no answer recorded):

1. **Court of the Profane Pleasures: no hero has a skill list.** mordheimer's page ticks nothing for any of the five
   heroes, and no other hero in the catalogue has none. Can you read the skill table from the original?
2. **No Vampire learns "Undead Vampires"** (Transfixing Glare, Mist Form and the other forms). The Undead list's
   Vampire has Combat, Academic, Strength and Speed only. Add the group to him, or drop it?
3. **Hired swords with no skill list.** Most are right by their sources: they gain no experience, they are wanderers,
   or they have fixed skills (the Ninja, Elf Mage, Bone Goliath, Chaos Fury, Clan Skryre Rat Ogre, Chaos Wanderer and
   Berserker, Lazar, Tosher, Snotling Helpa). The Fire-eater, Ex-Blood Bowl Player and Hobgoblin Sneaky Git print no
   skill line at all, so they stay without one.
4. **"Snotling Mob (consists of 5 Snotlings)"** is a fighter's name in the Night Goblins list. The count belongs in
   a rule.

New from this pass:

5. **Human Scout: Expert Hunter is a rule he always has, but the book makes it a skill he may choose.** Nemesis Crown:
   "Alternatively, he may choose one of the new Human Scout skills, below", listing Expert Hunter and Sit in Wait. Your
   27 Nov decision gives him Infiltration (for Sit in Wait) from the start, so I left Expert Hunter as it stands.
   Should it be a skill he learns instead? The same page limits his Shooting choices to Quick Shot, Eagle Eyes and
   Trick Shooter, while we give him the whole Shooting list.
6. **Cardinal of Contagion profile.** We hold T1 W3, as the PDF's columns print it. But that PDF's header runs
   "T A W I", and every other human priest is T3 W1. Is it T3 W1 I3 A1?
7. **Kislev Ranger's Seeker.** It is a rule on mordheimer ("may modify one Exploration die by +/-1", flagged with a
   FAQ marker), but we hold it as a special skill he may learn. Which is it?
8. **Strigoi equipment list.** The PDF draft prices the Hammer at 5 gc beside the Mace at 3, and both fold into our
   one Club, Mace or Hammer item at 3. Is the 5 a misprint?
9. **The Snake Charmer starts with three snakes.** Our Snake beast (Mutiny in Marienburg's bestiary) exists, but
   nothing gives them to him. Should they be added to his kit, or is the rule text enough?
10. **The Wolf Priest's wolf** has a profile but no price in the source. It stays as a line in his description.

Judgment calls made (say if any is wrong):

- The extra-profile lines use your persona rule's wording. For the template fighters the lines are a rule of his own
  with no "add it yourself" sentence, because a cart's wheels and a Devout's forms are not separate models. The
  Devout's two forms restate what his Fluctuating Form rule already says, as numbers.
- Bog Hunter and Maiden Guide get the whole Academic list for one or two named Academic skills, as the Mule Skinner
  already does. The app warns rather than blocks, so the wider list is guidance.
- The Swivel Gunner's and Old Smuggler's peg-leg Movement (the PDF's "4(3)") was left as their descriptions already
  word it.
- Not changed, noted only: Viper Familiar S "2/4*" is held as 2 (its Poison rule says S4); Old Prospector T "3/4*" is
  held as 3 (his Resilient skill gives the 4); the Sorcerous Society list's Familiar costs 20 gc where the item costs
  20 + 2D6 (a list price).

## For production

Rerun `seed_warband_templates`, `seed_hired_swords`, `seed_dramatis_personae` and `seed_bestiary`, or `seed_all`.
