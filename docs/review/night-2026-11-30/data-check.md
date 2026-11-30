# Catalogue data check: warband lists, skills, spells, items (30 Nov 2026)

This report only lists findings. No data, seeders, import code or overrides were changed.

**How it was checked.** A fresh database (`mordheim_datacheck`) was seeded with `seed_all`. `catalogue_import/build.py` was run again in a temporary copy, and all 16 files in `out/` came out byte-identical to the committed ones, so `out/` is up to date. The checks were Django shell queries over the book rows (`campaign IS NULL`), plus the import's sources. Many oddities are already recorded in the PDF drafts' `flags` (`backend/catalogue_import/sources/pdf-warbands/*.json`) as "as printed". Those are only repeated here where they still need a decision.

Confidence: **High** means the data is clearly wrong or contradicts itself. **Medium** means it is very likely wrong but needs the book. **Low** means a question or an inconsistency.

## The 10 most important findings

1. **Dramatis personae lose their dice and dash stats** (High). `catalogue_import/personae.py:38` `number()` turns anything that isn't a number into 0, and persona rows don't keep `written_stats`. As a result, Belandysh, Condemned Champion of Chen is seeded as WS0 S0 T0 I0 A0 when the source prints WS D6, S D6, T D6, I D6, A D3. The Headless Horseman is seeded at M0 (the source prints "-", because he rides his Steed at M8). Penthesilea loses her "5*" on M and I. In the same import only the first profile is kept, so Tol'Agath, Maglah Khan's Giant Wolf, the Horseman's Steed and William's Pant. Horse are dropped. *Fix:* read persona stats the way template fighters are read (number plus `written_stats`). Ask William whether a mount's profile should live in the description or as a beast.
2. **Merchant Caravans has no leader, although its Merchant says he is one** (High). Merchant (1-1, 20 XP) has `is_leader` false. His own special says "A Merchant is always the warband's leader", and so does the warband rule Merchant. *Fix:* mark him the leader.
3. **Court of the Profane Pleasures: five heroes with no skill lists and no leader** (High that the list is incomplete). Whipmaster, Danseuse, Flesh Merchant, Priest of Obscene and Devout each have `skill_types: []` and are all 0-1. mordheimer's page (`sources/testwarbands-2026-10-31/warbands/court-of-the-profane-pleasures.json`) has every skill box unticked and no Leader rule. These are the only heroes in the whole catalogue with no skill group. *Question:* can William read the skill table and the leader from Tuomas Pirinen's original?
4. **No Vampire can learn the "Undead Vampires" skills** (Medium-high). `overrides.json:1830` opens the group (Transfixing Glare, Mist Form, Ratswarm Form, Bat Form, Giant Wolf Form; note "Vampire only") to Undead. But the Undead list's Vampire has `skill_types` of Combat, Academic, Strength and Speed only, so no unit has the group on his list. *Question:* add "Undead Vampires" to the Vampire's skill groups, or drop the group?
5. **Armour filing is wrong both ways, and the app acts on it** (High). The wizard-in-armour warning (`units/caster_armour.py`) and Half Price Armour (Body Armour subtype) both read type and subtype:
   - Body Armour items that give no armour save: **Magic War Paint** (no rules at all), **Enchanted Skins** (a 6+ *special* save plus 5+ against magic), **Insulation Robe** (a 3+ save against electrical damage only, plus -1 M and -1 I). An Amazon Priestess in Enchanted Skins will be warned about wearing armour, and Half Price Armour halves all three.
   - Non-armour filed as Armour: **Throat Guard** (Helmet; "adds nothing to the armour save"), **Skull Cap** (Helmet; +1 Toughness), **Horo** (Cloak; a save only against shooting while riding). All three trigger the wizard warning.
   - Saves filed as Miscellaneous with no save fields: **Sea Dragon Cloak** (5+ in close combat, 4+ against missiles), **Sea Dragon Cloak (Druchii)**, **Wolfcloak** (+1 against shooting).
   - **Kite Shield**: its save is free text ("5+ on foot, 6+ mounted…"), with `save_bonus` null and `save_slot` blank, so it adds nothing to a computed save.
   - The full list of odd members per subtype is in the Items section.
6. **Eight items have no rules and five have no price** (High; known gaps that are still live). "Rules not written yet: check the book" is on Albion Cloth, Alcoholic Spirits, Cathayan Firesticks/Firepots, Dispel Scroll, Magic War Paint, Nipponese Skyrocket, Stiletto Blade and War Chain. War Chain also has no strength or range. "No price in the book: agree one" is on Bagh Nakh, Bec de Corbin, Firepots Miragliano, Masterwork Heavy Armour and Warpstone Token.
7. **Twenty hired swords can never take a skill, and the Genie can't cast** (Medium). These have empty `available_skill_types`: Bone Goliath, Chaos Berserker, Chaos Fury, Chaos Wanderer, Clan Skryre Rat Ogre, the three Dark Elf Corsairs hirelings, Elf Mage, Ex-Blood Bowl Player, Fire-eater, Genie, Hobgoblin Sneaky Git, Lazar, Lisette Leerer, Ninja, Sam Warble, Snotling Helpa, Tosher and Trancas Quendalmanliye. Some are right: Lazar's and the Snotling Helpa's rules say they gain no skills, and monsters gain none. Most aren't stated either way. mordheimer ticks "special" for the Ninja, but no group was made for him. The **Genie** has `caster` "No" but holds four Elemental lores with `spell_picks` 1 (`apps/hirelings/data/hired-swords.json`). *Question:* which of these gain experience, and from which lists? *Fix:* make the Genie a Wizard.
8. **Trolls and other monsters are Large in some lists and not in others** (Medium). The Troll in Orc Mob, Black Orcs and Night Goblins (1c) is Large. The **Goblin Raiders Stone Troll** and the **Night Goblins (Karak Azgal) Troll** are not, with the same profile and price. Also not Large: **Necromancer Undead Golem** (W3, 200 gc), **Wood Elves, The Asrai Way-farers Wood Spirit** (W3, 190 gc), **Guild of Disgraced Engineers Gyrocopter**, **Carnival of Chaos Plague Cart** and **Drowned Dead Jolly Boat**. Large drives the Large Special skills and target rules. *Question:* should every Troll-sized model be Large?
9. **Two-thirds of warband types have no side** (Medium). 104 of 160 types are in no Good, Evil, Chaos, Mercenaries or Sigmarite group. Seventeen hireling access lines name a side. Chaos Wanderer, Chaos Berserker and Jezzail Gunner are "+Chaos". Dark Emissary, Kromwell, Sigmund Spindle and the Headless Horseman are "+Evil". Estella Mab, Fleur Mab, Oxyotl and The Grandmother are "-Chaos". So the Court of Profane Pleasures and the Cursed Cavalcade read "Not usually available" for the Chaos hired swords, yet may hire Estella Mab. Six types are in no group at all: Fen Guard, Lords of the Marsh, Masters of Horror, Pit Fighters (old), The Brood of Ghurash and Werewolf Hunting Pack. *Question:* finish the sides (the report says the hired-swords pass would give them), at least for types that name a god or an alignment.
10. **Two warband rules contain broken table markup** (High, small). In **Forest Goblins → Animosity** and **Merchant Caravans → Trade**, a markdown table was flattened onto one line ("| D6 | Gold coins | | --- | … | | 1-2 | Half the item's basic price |"), and the page shows it as text. *Fix:* write them as lines or a proper table in the source or the import.

---

## Warband lists (templates) and warband types

What holds: 149 book templates and 160 types; every book type has exactly one book template, and no template serves an archived type. Every fighter's skill groups and spell lores name a group or lore that exists (variant changes too). Every `who` fighter key and every variant a rule, line or change names exists. No list line points at an archived item, and every list line names an item (the 27 with no item are material lines: gromril, ithilmar, darksteel, silver, obsidian, dark-elf blade). Every upgrade has a price. No rule is duplicated within a template. The rulebook lists (Mercenaries and their three variants, Cult of the Possessed, Witch Hunters, Sisters of Sigmar, Undead, Skaven, Orc Mob, Dwarf Treasure Hunters) match the book's profiles, prices and counts.

### Leaders

| List | What | Status |
| --- | --- | --- |
| Merchant Caravans | Merchant not marked; his rule says leader | Fix (top 10) |
| Court of the Profane Pleasures | no leader, all heroes 0-1 | Question (top 10) |
| The Restless Dead | Liche 1-1, 20 XP, not leader; nothing in his rules says who leads | Medium: probably the leader |
| Lustrian Reavers (Facebook 2024) | no leader; all five heroes 0-1, starting XP 17-24; max 10 models | Low: read the source |
| Adventurers, Bretonnian Knights-Errant, The Lost | no standing leader by the book | Flagged in PDF drafts; fine |
| Underworld Alliance | two leaders (Goblin Bully, Slum Lord) | Flagged; fine |
| Savage Orcs (Athel Loren) | leader Black Orc is 0-2, so a warband can have none | Flagged ("Decision 4"); still a question |
| Dreamwalkers | Dreamer leader is 0-1 | Flagged; fine |

### Hero counts over 6

- **The Lost**: Baron 1-3, Elder 0-2 and Greenjack 0-2 add up to 7 (max 18 models). Nothing caps it. Low: question.
- **Hobgoblins (Khemri)**: Loot Boy is a hero with no maximum, because the PDF prints none (flagged). Suggest 0-4 (six less the Khan and Magi), or a rule.
- Dwarf Troll Slayers (7) and Hobgoblin Horde (8) are capped by warband rules (flagged); fine.

### Profiles

- **Cursed Dwarves Priest W4** (`pdf-warbands/cursed-dwarves.json:191`, "as printed"). Every other Cursed Dwarf hero is W1 and the Dwarf race maximum is W3, so this is almost certainly a misprint for W1. Medium.
- **The Restless Dead Liche** is 4/2/2/2/2/4/4/1/8 (S2 T2 W4), as mordheimer prints it. Low: worth one look at the BTB PDF.
- Stats above the fighter's race maximum. These raise the app's "above race maximum" warning on day one:
  - Call of the Night Haint Mourngul has race Spirit (M5, S4, T3 maximum) but M6 S5 T5.
  - Poltergeist has BS1 against Spirit's BS0.
  - Drowned Dead Jolly Boat (a boat) has race Undead with T7 W4.
  - Masters of Horror Flesh Construct has T5 and Necrarchs Banshee T4, both above their race.
  - Necrarchs Wight has M5 against M4.
  - The Fallen Revenant has M6 against M4.
  - Strigoi Charnel Guard has BS3 against the Ghoul's 2.
  - Goblin Raiders Big Boss has Ld8 against the Goblin's 7.
  - Wood Spirit (Asrai) has T4 against Spirit's 3.
  - *Suggestion:* give constructs, boats and spirits no race, as other creatures have, or their own race.
  - Ld 10 on Flagellants, Pilgrims, Eunuchs, Ruffians and the Adventurers' Barbarian is the book's; fine.
- Written-stat slips (Low):
  - Lustrian Reavers Tilean Hunting Hawk has M stored as text "12" with no number. A plain 12 would do.
  - Night Goblins (web) Cave Squig M is "2d6" in lower case; every other squig has "2D6".

### Prices and counts

- **List prices far from the store**: every big mismatch is "as printed" in the PDF drafts, but each is worth a yes from William:
  - Call of the Night Haint Crossbow 10 gc. The PDF has Bow 15 and Crossbow 10, probably swapped.
  - Sorcerous Society Heavy Armour 20 (store 50).
  - Assassin Squad Flash Powder 10 (25).
  - Knights of the Bitter Moors Horseman's Hammer 30 (12).
  - Magic Acorn 100 in Fen Guard and Militant Mootlanders (store 250).
  - Lizardmen Light Armour 50 is the book's own rule; fine.
- **Skaven of Clan Pestilens (Lustria)** sells the same Censer twice: 75 gc as "Plague Censer" and 100 gc as "Plague Censor". One of the two is wrong. Medium.
- **Pit Fighters (old)** sells Spiked Gauntlet twice: 15 as "Fist spike" and 20. Low.
- **Henchmen at 0 gc**: the Swabbies (Pirates, Sartosan, Bretonnian Buccaneers, Estalian Corsairs, Wasteland Privateers) are the book's. Also at 0 gc: Lothern Sea Patrol Raw Recruit, Ghost Pirates Bloated, Pirates of the Cathayan Sea Floordog, Slayer Pirates Thaggi and The Cursed Cavalcade Captured Thrall. Low: confirm.
- **Henchmen starting with 2 XP**: Fen Guard Dryad and Treekin; Sea Ghosts Sea Ranger, Minstrel and Wildkin. Low: confirm against the PDFs.
- **Group sizes**: 201 henchmen carry 1-5 and 225 carry none, with no pattern. Some 1-5 groups have a lower `max_count`: Forest Goblins Gigantic Spider (max 1), Night Goblins Troll (max 1), Night Goblins "Snotling Mob (consists of 5 Snotlings)" (max 1; the count belongs in the rules, not the name). The Forest Goblins (Lustria) Gigantic Spider has none. This is harmless today because `max_count` caps it, but it is inconsistent. Low.
- **No list and no fixed kit** on two heroes: Norse Explorers Wulfen and Marauders of Chaos Condemned. Suggest a fixed-kit line ("None. Fights with claws.") so the Loadout doesn't look broken. The animals without either are fine.

### Rules text

- The broken tables in Forest Goblins Animosity and Merchant Caravans Trade are in the top 10.
- 18 templates have no warband rules at all: Averlander Mercenaries, Mages, Metal Mongers, Necromancer, Sisters of Sigmar, Skaven, Skaven of Clan Mors, every Clan Pestilens, Clan Pristekk, both Clan Skryre KAZ/REL, The Restless Dead, Undead, Witch Hunters, Wood Elves of Arden and Woodsmen de Artois. The rulebook ones are right to have none (their rules sit on the fighters). Low: check The Restless Dead and Necromancer.

## Skills and skill groups

What holds: 565 skills and 137 groups, none archived. No skill is in no group, and no group is empty. No two skills share a name. No prebattle roll lacks its text, and no text lacks its roll. No markup is left in descriptions. No group nobody can learn, apart from the ones below. Earliest adopter: checked in the database, no skill group or lore sits in a later setting than any list that names it, and the report's 5 skill moves and 36 item moves are applied.

- **Undead Vampires** has no Vampire on it (top 10).
- **Holy** (Martyr, Charitable, Slayer of the Heretic and 7 more; note "Path of The One (Preacher) and Path of Sigmar (Holy Vow) path-takers only") is open to everyone, but no list fighter and no hireling names it, so nobody has it. Low: question.
- Open to a list but on no fighter: "Amazons" is open to Amazons (Mordheim), but that list's heroes don't name it (mordheimer ticks no special box). "Orcs" is open to Savage Orcs (Athel Loren), whose heroes name only the core lists. "Ogres" is open to Ogre Hunting Party, whose heroes take their own list. Low: probably intended, but worth one look.
- The 23 **"Hired Sword - X"** groups (Reaper, Imperial Assassin, Kislev Ranger, …) are `for_everyone` true. Only the hired sword names each one, but the Skills page will read "everyone" under who learns it. Suggest false with no lines, or a note. Low.
- **Excellent Sight** and **Scent Hound** have the same text ("the hero spots hidden enemies from twice his initiative in inches"). Under William's rule (same effect, another name), this is a question for him. Low.
- Short descriptions are all complete rules ("Frenzy: The warrior is subject to frenzy."). "Mystic Aura: Maghu only." keeps its limit in the description, which follows the rule.

## Spells and lores

What holds: 532 spells in 92 lores. Every lore a list fighter or hireling names exists. Every spell has text. Every difficulty is a number, apart from one "Special" and the Alchemist's 6 Potion Recipes (no difficulty, by design).

- **Clan Skryre Magic** holds one spell (Chain Lightning) and **Light and Silence** holds two (Light, Silence), and no fighter or hireling names either. Clan Skryre Magic looks like it backs the Warp Blades item ("knows the Chain Lightning spell"). Low: confirm both are wanted as lores.
- Several lores are near-copies kept per warband: Spells of the Djedhi and Spells of the Lothern Sea share 5 spells; Nurgle Rituals and Onogal Rituals share 5; Charms and Hexes and its Strigos copy share 5; Mortuary Cult Scrolls and its Nehekhara Tomb Guards copy share 6; Funerary Rites and its Vampire Hunters copy share 6. This matches how lists are kept apart; noted only in case William wants one lore per text.
- **Genie**: lores but not a caster (top 10). Alchemist (Potion Recipes) and Runesmith Journeyman (Runes) have lores without being casters, which is right.

## Items

What holds: 573 book items (476 from the import and 97 bestiary creatures). Every `{{table:N}}` marker points at a table that exists. Seven rules carry a table with no marker (Horn of the Wild Hunt, the three Maps, Mortis Engine, Field Trebuchet, Ratling Gun); the page appends those after the text (`features/items/utils/item-rules.ts`), so nothing is lost. No item lacks any price row except four hireling-only pieces (Fist, Bo, Pox Staff, Hunter's Cloak), and no price row is closed to everyone.

### Odd members of each armour subtype

| Subtype | Odd member | Why |
| --- | --- | --- |
| Body Armour | Magic War Paint | No rules, no save; "Rules not written yet" |
| Body Armour | Enchanted Skins | A special (ward) save, not armour |
| Body Armour | Insulation Robe | Save against electrical damage only |
| Body Armour | Iron Bark | +2, slot "extra", no save text; breaks on first failed save |
| Body Armour | Cathayan Quilted Silk Armour | +1, slot "extra", no save text; stacks with armour |
| Body Armour | Steel Cloth | 6+ alone, +1 under armour, slot "extra" |
| Body Armour | Body Armour (Assassin Squad, 15 gc, 6+, re-roll, Skaven only) | Named the same as its subtype, so it is confusing in filters and pickers; suggest "Skaven Body Armour" |
| Body Armour | Masterwork Heavy Armour | No price |
| Shield | Kite Shield | Save as free text, no bonus or slot |
| Shield | Buckler | No save (right: it parries) |
| Helmet | Throat Guard, Skull Cap | Not armour (see top 10) |
| Helmet | Cooking Pot Helmet, Dwarf Helm, Helmet | Fine (Avoid Stun) |
| Cloak | Horo | A save only against shooting while mounted |
| Cloak | Beast Hide/Wyvern Hide Cloak | 6+ that strength can't modify, slot "extra"; fine |
| Barding | Barding, Bretonnian Barding | Fine |

`save_value` against `save_bonus`: every Armour item that has a save written in text has a matching bonus (6+ = 1, 5+ = 2, 4+ = 3). The disagreements are the items above that have a bonus and no text (Iron Bark, Cathayan Quilted Silk, Holy Shield, Shield of Sigmar), and Kite Shield, which has text and no bonus.

### Weapons

- **Swivel Gun** has S and range blank, but its own rule text says "Maximum Range: 36"; Strength: 5; Armour Save -2". High: fill them in.
- Also blank: War Chain (nothing at all), Scourge (rules say +1 S with no armour, -1 with armour), Warp Blades (+1 S), and Stickfire Hose, Stickfire Pot and Vermin Pot (strength in the rules). Low.
- Inconsistent wording (Low):
  - Strength "+1" (Bagh Nakh, Greenwood Scythe) and "+2" (Great Scimitar), where 30 others say "As user +1" or "As user +2".
  - Caber is "As user +?".
  - Range "Close combat" on 8 weapons and "Close Combat" on 110.
  - Jezzail is Blackpowder but Warplock Jezzail is Ranged.

### Prices and rarity

- Conflicting rows for one type: Blowpipe is both Rare 7 and Common for Forest Goblins (NC). Pike for House Guard is 12 gc Rare 9 and also 10 gc Rare 8 ("House Guard only"). Medium: drop one row each.
- Common items over 100 gc: Mortis Engine 195, Skeleton Chariot 200, Trade Wagon 180, Field Trebuchet 175. Rare 14-15 on 13 rows (Magic Acorn, Rhinox, Ship-of-the-Line, Dragon Turtle…). Scorpion Ring is 10 gc at Rare 11. Low: confirm as printed.
- Price rows with no cost: Poisoned Weapon "+25 gc" (Forest Goblins NC; the Lustria row says 25) and Krakensilver Weapon "4 x Price". These are fine as notes, but the NC row could carry 25 like the Lustria one.

### Name twins

These are kept apart and differ in effect, so they are fine under William's rule: Familiar / Familiar (Sorcerous Society); Sea Dragon Cloak / (Druchii); Misericordia / (Cursed Cavalcade); Poison Wind Globe / (Athel Loren); Quarter Staff / (Woodsmen de Artois); Scythe / (Khemri); Sunstaff / (Lustria); Chaos Troll / (Mutiny in Marienburg); Falcon / Falcon/Hawk. Censer and Plague Censer (Mousillon) differ in their Fog of Death rule; fine, but see the Pestilens (Lustria) list above.

### Subtypes

Miscellaneous holds 160 items with no subtype. Seven subtypes are used once or twice (Consumable, Trade Good, Charm, Cursed Relic, Boat Part, Vehicle Upgrade, Equipment 19), so a filter on them finds almost nothing. Low: either file the 160 or fold the one-offs back.

## Hired swords and dramatis personae

What holds: 133 hired swords and 61 personae. Every skill group and lore they name exists, and every fee's kind is one of gold, replaces_hero, special or none.

- **Profiles**: see top 10 #1 (Belandysh, the Headless Horseman, Penthesilea).
- **Upkeep "gold" of nothing**: The Foole, The Headless Horseman and "Busty" Gwen have `upkeep_fee` kind gold with no gold, dice, resource or note. The source has no upkeep line for them. Medium: should be kind none (or "special: see his rules" for Gwen, whose hire is "See special rules").
- **Hire "special" with no words**: Bertha Bestraufrung, Dark Emissary, Penthesilea, Truthsayer and "Busty" Gwen. Each has a "Hiring Fee (…)" or "Sought Out" special, so the "See his rules." fallback is right; noted only so nobody "fixes" it.
- **Skill access**: see top 10 #7. The personae having none is normal (they gain no experience).

## Other

- **Karak Eight Peaks**: `seed_exploration_charts` skips "Karak Eight Peaks Exploration" because the setting isn't seeded. Either the setting is missing from the settings list, or the chart file is ahead of it. Low.
- **Races**: several fighters (Dark Elves list) use "Elf" while the other Dark Elf lists use "Elf (Druchii)" (T3 maximum against T4). This was deliberate per `template_answers.py`, and is noted only as a question.
