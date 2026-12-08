# Items, skills and lores audit, 7 Dec 2026

William, 7 Dec 2026: look for "items/skills/list issues with data that we are missing or clearly wrong when checked
against their source". This pass covered items (wargear), item rules, skills, skill groups and spells/lores; the
warband lists, hired swords, dramatis personae and the bestiary were audited separately.

**How it was checked.** Throwaway checkers compared `backend/catalogue_import/out/` (and a freshly seeded database)
with the sources: mordheimer's items (cost, dice, rarity, range, strength, save, every special rule by name, the
caveats), the MiM list (every price row), the PDF pages' and the snapshot's special equipment (price and rarity for
their warband), mordheimer's skills (by name and wording, and the ones ours lack), the Cursed Cavalcade's skills,
mordheimer's spell lists (every spell's name, difficulty and numbers), and the output itself: HTML or entity
leftovers, mojibake, doubled words, `{{table:N}}` markers against the tables held, tables left as lines of text,
items with no price row or no buyer, weapons with no range or strength, armour with no save, skills in no group,
groups naming missing skills, skill groups named by template fighters and hirelings, lores whose rolls skip, spells
with no difficulty, the pre-battle roll list's items and skills.

Most of it came back clean: the earlier items and skills audits (27 Nov 2026) and William's decisions in
`overrides.json` already settle nearly every difference from the sources, and none of those was touched.

## Fixed

Rebuilt `out/` (`python -I catalogue_import/build.py`); `seed_all` seeds it; tests in
`catalogue_import/tests/test_items_skills_audit.py` and the seeding characterisation test.

**Items (2 kinds of fix, 15 items)**

- **Tables left as text (2 rules).** Skavenbrew's effect table (Athel Loren, Clan Skryre) and Experimental
  Technology's Experimental Weapon chart (Metal Mongers, a shared rule) were lines of "D6 | Effect" text, so no page
  drew them as tables and a pre-battle roll couldn't read the row it landed on. A PDF stub's or page's item rule now
  turns its lines of cells into a `{columns, rows}` table where they stood (`text.item_rule_tables`, used by
  `pdf_warbands.py`).
- **A table in a summary (1 rule).** The Scroll of the Rat Familiar's Rat Familiar rule had its profile table as its
  one-line summary, shown bold over the table itself. A summary holds no table (`rules.py`).
- **Stat lines (12 weapons).** The Scourge had no range or strength (its rules call it "a blunt close combat weapon"
  and move the user's Strength): Close Combat, As user. The Warp Blades had no range: Close Combat. The Greenwood
  Scythe, Great Scimitar and Bagh Nakh read "+1"/"+2" where every other weapon reads "As user +1"/"+2"
  (`overrides.json` `item_stats`). Eight weapons read "Close combat" against the 112 that read "Close Combat"
  (`item_overrides.tidy_ranges`).

**Skills (3 fixes, 21 skills)**

- **The Battle Monks of Cathay's missing skills (4).** Border Town Burning's special skills Lightning Speed, Leap of
  Faith, Human Shield and Warmonger (mordheimer's Battle Monks of Cathay page) were in no table of ours, so their
  group held only the four Mutiny in Marienburg skills. They are `extra_skills` rows now, worded from mordheimer;
  Warmonger opens "Emissary only." as the book limits it.
- **The Ninja's skills (BUG-54's aliases).** The Ninja hired sword has "Lightning Speed and Leap of Faith from the
  Battle Monks special skills"; because we had neither, BUG-54 aliased them onto Lightning Reflexes and Leap, which do
  other things (strike first when charged; leap D6"). The aliases are gone (`apps/core/book_lookups.py`) and he now
  gets the real ones (the seeding test pins it).
- **Mutiny in Marienburg skills in Mordheim 1a (16).** Skills whose own text says "(MiM)" but which mordheimer lacks
  fell to Mordheim 1a by default, so they showed in every Mordheim campaign. Falconer, Tunneler, Tinkerer, Quick
  Thinker, Pick Locks, Slaver, Cutpurse, Unblinking Eye, Metallic Body, Respirator and Tinker-Rat take Mutiny in
  Marienburg; where an earlier warband uses one, William's earliest-adopter rule (27 Nov 2026) puts it there
  instead: Heron Strike, Swallow Kick, Water Form and Inch Punch Border Town Burning (the Battle Monks), Virtue of the
  Squire Mordheim 1b (the Bretonnian Knights). Backstabber and Luck stay Mordheim, where a Mordheim hired sword uses
  them. (`setting_assignments.skills`, sibling of William's own Master Inventor entry.)

**Spells and lores:** nothing to fix. Every spell on mordheimer's lists is ours with its difficulty and numbers; the
odd lores (Clan Skryre Magic's one spell, the Liche's Living Horror, the Sacrificial Ritual, the Potion Recipes' no
difficulty) are the books' own.

## For William

1. **A warband's own list sells an item its store calls "Not usually available" (44 items, 123 warband types).**
   The template's equipment list (or special equipment) sells the item, but no price row names that type, its group
   or everyone, so the store warns as if the warband couldn't usually buy it. You
   settled four of these one by one (Serpent Staff, Asp Arrows and Nehekharan Javelins for the Nehekhara Tomb Guards;
   the Sea Dragon Cloak) by adding the type to the item's row; the rest are below. Some are deliberate (you kept
   Ball and Chain from the Forest Goblins, and the Black Dwarfs from the Gnoblar Fighter), so nothing was changed.
   **Recommendation:** one rule instead of 123 overrides: an item on a warband type's own list counts as usually
   available to that type (who-can reads the template's lines), keeping the warning only for items off its lists.
   Otherwise, a yes per row and they go in `item_warbands_add`.

   | Item | Warband types whose own list sells it |
   | --- | --- |
   | Ball and Chain | underworld-alliance |
   | Beastlash | druchii |
   | Belaying Pins | drowned-dead, sea-ghosts, shallows-beasts |
   | Blowpipe | lustrian-reavers, nipponese-expedition, savage-orcs-sar, silent-brotherhood, skaven-of-clan-mors, skaven-of-clan-skryre-kaz, underworld-alliance |
   | Boat Hook | araby-smugglers, bretonnian-buccaneers, estalian-corsairs, ghost-pirates, lothern-sea-patrol, orc-pirates, pirates-of-the-cathayan-sea, sartosan-pirates, sea-ghosts, shallows-beasts, slayer-pirates, wasteland-privateers, watchmen |
   | Boss Pole | goblin-raiders |
   | Cathayan Silk Clothes | battle-monks-of-cathay, merchant-caravans |
   | Chain Sticks | pirates-of-the-cathayan-sea |
   | Cleaver | halflings, maneaters, militiant-mootlanders, ogre-hunting-party |
   | Compass | sea-ghosts, shallows-beasts |
   | Double-barrelled Pistol | ostlanders |
   | Dwarf Axe | adventurers, dwarf-grudgebearers, dwarf-guildsmen, dwarf-slayers, dwarf-troll-slayers, guild-of-disgraced-engineers, pit-fighters, pit-fighters-old |
   | Elven Runestones | wood-elves-of-athel-loren |
   | Elven Wine | sea-ghosts, wood-elves-of-arden, wood-elves-of-athel-loren |
   | Fighting Claws | assassin-squad-knives-from-the-dark, skaven-of-clan-mors, skaven-of-clan-skryre-kaz |
   | Forest Cloak | outlaws-of-stirwood-forest-redux |
   | Giant Wolf | goblin-raiders |
   | Harpoon Crossbow | ogre-hunting-party |
   | Hook Hand | drowned-dead |
   | Javelins | amazons-lustria, khorne-raiders, lustrian-reavers, pit-fighters-old, slayer-pirates, wood-elf-scouts |
   | Katar | araby-smugglers, arabyan-nomads, arabyan-theives, necromancer |
   | Main Gauche | dreamwalkers-cult-of-morr |
   | Man-catcher | lords-of-the-marsh, underworld-alliance |
   | Obsidian Weapon | sons-of-hashut |
   | Ogre Club | ogre-hunting-party |
   | Peg Leg | drowned-dead |
   | Poison Daggers | goblin-raiders |
   | Quarter Staff | pirates-of-the-cathayan-sea |
   | Rapier | adventurers, bretonnian-brigands, dreamwalkers-cult-of-morr, estalian-corsairs, house-guard, necrarchs, slavers |
   | Repeater Handgun | guild-of-disgraced-engineers |
   | Repeater Pistol | guild-of-disgraced-engineers |
   | Riding/Draft Horse | bretonnian-brigands, bretonnian-grail-companions, disciples-of-maldred, ghutani, knights-of-the-bitter-moors, muzil, turjuk |
   | Sigmarite Warhammer | protectorate-of-sigmar |
   | Spy Glass | drowned-dead |
   | Squig Prodder | savage-orcs-sar, underworld-alliance |
   | Steel Whip | khorne-raiders |
   | Swivel Gun | bretonnian-buccaneers, estalian-corsairs, pirates-of-the-cathayan-sea, sartosan-pirates, wasteland-privateers |
   | Tenderiser | halflings |
   | Trident | militiant-mootlanders, pit-fighters-old, shallows-beasts |
   | Warhorse | blood-dragons, bretonnian-brigands, bretonnian-grail-companions, bretonnian-knights-errant, disciples-of-maldred, knights-of-the-bitter-moors |
   | Warplock pistol | metal-mongers, skaven-of-clan-mors, skaven-of-clan-moulder, skaven-of-clan-pestilens-lus, skaven-of-clan-pestilens-mou, skaven-of-clan-skryre-ath, skaven-of-clan-skryre-kaz |
   | Warpstone Amulet | underworld-alliance |
   | Weeping Blades | assassin-squad-knives-from-the-dark, skaven-of-clan-mors, skaven-of-clan-skryre-kaz, underworld-alliance |
   | Wolfcloak | goblin-raiders, ostermarkers |

2. **Energy Focus for the Battle Monks of Cathay.** Border Town Burning gives the Battle Monks Energy Focus (no
   limit in the warband), the same effect as the Cathayan Sea pirates' Energy Focus, which you kept as "Dragon Monks
   only." (15 Nov 2026, decisions 19 and 20). One skill per name, so it can't be both. Options: (a) the Battle Monks'
   group holds ours, the limit moving into the Pirates of the Cathayan Sea group's note ("Energy Focus: Dragon Monks
   only."), (b) a split "Energy Focus (Battle Monks of Cathay)" with the book's words, (c) leave the Battle Monks
   without it. Recommendation (a). Left out for now.
3. **The four Mutiny in Marienburg skills in the Battle Monks of Cathay group** (Heron Strike, Swallow Kick, Water
   Form, Inch Punch: our table's, tagged MiM). Border Town Burning's Battle Monks don't have them; they look like a
   Mutiny in Marienburg addition for Cathayan monks. Keep them in the group, or give them a Mutiny in Marienburg
   group of their own?
4. **Same effect, another name** (kept apart, as the rule says): Art of Silent Death (the Skaven's, which the Ninja
   also holds, worded "The Skaven ...") and the Cathayan Sea pirates' Art of the Silent Death; Excellent Sight (Wood
   Elves, Druchii) and Scent Hound (Ogres), now word for word the same. Merge either pair?
5. **Item names in lower case**, as their sources spell them: Warplock pistol, Crossbow pistol, Double-handed weapon,
   Snake Charmer's flute (mordheimer); Long daggers, Clockwork pistol, Clockwork rifle, Shock rod, Orichalcum token
   (PDFs). Title case them? (Other data finds items by name, so it's a small rename pass, not a one-liner.)
6. **A custom weapon's default range is "Close combat"** (`apps/items/serializers.py: WEAPON_DEFAULTS`, the item
   form's placeholder) while the book's weapons now all read "Close Combat". Match the default to the books?
7. **Caber** (Mutiny in Marienburg, Albion Commandos) reads strength "As user +?" with only Two-handed for rules, as
   our MiM list has it. Its rules are flagged as unwritten in the import report; a number for it is yours.

## William's answers (8 Dec 2026)

1. **"yes if on a list then available".** The store already read it so: who-can's step 4
   (`apps/warbands/services/who_can.py`, since 21 Nov 2026) gives a warband every item its own warband list sells in
   its variant, whatever the price rows name. A fresh seed confirms it: in a campaign with every setting ticked, and
   in one with only the settings always on, no item any book list sells reads "Not available" for a warband of that
   list's type (a warband of every type a book list serves raised and read once). The table above came from comparing the price rows with the
   lists, not from who-can. Where it did still warn was the warband list editor: its `who-can/`
   (`warband_templates/services/template_who_can.py`) read the template's types without its lists, so every line
   of the table showed "Not available for Druchii." under it in Equipment lists. It now reads the items the list's
   own lines sell (every variant's, as the editor shows them all; `resolve.template_item_ids`, one query whatever the
   list's length), so a line on the list never warns, and an item off it still does. No override was added.
2. **"yes that works"** (option a). The Battle Monks of Cathay group holds our one Energy Focus (an `extra_skills`
   row, in the Pirates' wording without its limit: "Fighting unarmed, the Hero may give up any number of his
   Attacks, each for +1 Strength in close combat."), and the Pirates of the Cathayan Sea group holds the same skill
   with the note "Energy Focus: Dragon Monks only." (the page's `skillGroup.note`, its skill now `ours`). Its
   setting is mordheimer's for Border Town Burning's (Mordheim 1c, as Lightning Speed's), earlier than Sartosa.
3. **"we can just leave them".** Heron Strike, Swallow Kick, Water Form and Inch Punch stay in the Battle Monks of
   Cathay group (a test pins it).
4. **"first one yes, second keep separate".** Art of the Silent Death is gone: the Pirates of the Cathayan Sea group
   holds our **Art of Silent Death**, the rulebook's name (Skaven of Clan Eshin), which the Skaven group, the Ninja and
   two dramatis personae already held. Its text is the rulebook's worded for any warrior
   ("The warrior has patiently mastered ... with his bare hands ..."; `skill_descriptions`), as Crude Belch was,
   since a human now learns it; the Pirates' extra sentence (a weapon in hand loses the critical on a 5) is what
   "with his bare hands" already says. No template fighter or hireling started with or learned the Pirates' name,
   so nothing else moved. The Dragon Monks' warband rules "Art of Silent Death" (the Pirates' and the Battle Monks', about
   fighting unarmed) are rules, not this skill, and stay. Excellent Sight and Scent Hound stay two skills.
5. **"title case".** Warplock Pistol, Crossbow Pistol, Double-handed Weapon and Snake Charmer's Flute (mordheimer's,
   renamed by `item_names`), Long Daggers, Clockwork Pistol, Clockwork Rifle, Shock Rod and Orichalcum Token (the
   PDF pages' stubs, renamed in their files). The audit listed nine, and nine is all there are; "Double-handed"
   keeps its small second half as Double-barrelled Pistol does, and Bec de Corbin, Will o' Wisp and "Quarter Staff
   (Woodsmen de Artois)" keep their small words. The overrides keyed by the built name (`item_own_rules`,
   `miscellaneous_subtypes`, the two-handed wording's `covers`), the hired swords', dramatis personae's and Border
   Town Burning beasts' kits and the tests follow; the hired swords' Orichalcum token *fee* is a resource, not the
   item, and is unchanged. A test holds every item name in title case. A database seeded before keeps the old nine
   archived beside the new ones (the seeder matches by name), so production takes a wipe.
6. **"sure".** A custom weapon left without a range takes "Close Combat" (`items/serializers.py: WEAPON_DEFAULTS`),
   and the item form's placeholder reads "Close Combat or 24"".
7. **"will sort later".** The Caber is unchanged.
