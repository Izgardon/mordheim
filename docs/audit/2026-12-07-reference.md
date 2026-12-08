# Reference pages audit, 7 Dec 2026

Walked at 1440x900 and 360x780 (campaign "The Shattered Crown" and a workshop): Wargear, Skills,
Spells, Specials, Bestiary, Hired swords, Dramatis personae, Warband lists, Rules, Search
everything and the top bar search, with rows of each kind opened (an item with tables, a beast
with a profile, a skill group, a lore, a hired sword with tables in his rules, a persona paid in
campaign points, a list with variants), the sorts, the filters and the empty states.

## Fixed

### Layout

- Fixed: every search box (the reference pages', Search everything's, the top bar's) drew the
  field well on the input inside its framed box, so a darker box sat inside the frame. The frame
  is the well now.
- Fixed: a fee in resources ran over the next column on the web (Belandysh's "90 gc + 5 Campaign
  points" over his upkeep). Each part of a fee sits on a line of its own now, "90 gc" over "+ 5
  Campaign points", in a slightly wider column.
- Fixed: a phone's Bestiary row showed no price, though the list sorts by cost. It shows the
  price over its rarity, or Not sold, as a Wargear row does.
- Fixed: the Bestiary's web "In the store" cell was one bold line ("90 gc · Rare 10 · For
  everyone"). It is Price and Rarity columns, as Wargear's, each row one line high.
- Fixed: a phone's Warband lists row put its setting at its right in small grey, so long names
  wrapped in half the width. The setting rides the line under the name, as on the other pages.
- Fixed: a rule's tables showed as raw "D6 | Items | Cost" lines (the Arabian Merchant's three
  market tables, the Forest Goblins' Animosity). An open row's rule shows them as tables.
- Fixed: the Rules page ran its paragraphs the list's full width (about 160 characters a line).
  They stop at 72ch, as an open row's rules do.

### Filters and sorts

- Fixed: Spells was the one reference page with a search and no Setting dropdown. It has the
  shared one, shown once its lores come from two settings or more.
- Checked, no change needed: Hired swords sort by hire fee, upkeep and rating both ways;
  Dramatis personae by hire fee and upkeep both ways; the Bestiary by cost both ways and by kind;
  Specials by kind. Wargear's rarity both ways is William's fix of today, still uncommitted in the
  main checkout, so this branch leaves `Wargear.tsx` sorts and `wargear-rows.ts` sorts alone.

### Copy

- Fixed: "For everyone" is gone wherever who may take an entry is shown (William, 7 Dec 2026:
  "does not need to say 'for everyone' that can be removed"): the shared who line answers nothing
  for everyone, so the Bestiary's store line, Wargear's price rows, a skill group's Who learns,
  Search everything's skill groups, the item form's price preview and a hired sword's Who can hire
  (the whole section when it has nothing else to say) drop it. The server's `who_text`
  (`warband_templates/services/who.py`) already answered blank for everyone.
- Fixed: a fee with dice read "20 gc + 1D6"; it reads as the store writes a price, "20 + D6 gc".
- Fixed: a phone's hired sword row read "upkeep None"; it reads "no upkeep".
- Fixed: an open hired sword's Source named only his grade ("Grade 1c"); it names his setting, as
  Wargear's Source does.
- Fixed: Wargear's summary "128 items shown, what The Black Eagles can buy" reads "128 items The
  Black Eagles can buy"; with the switch off, "40 not usually" reads "40 not usually available".
- Fixed: an item's external link read "Open its page"; it reads "Source page" with the external
  link mark.
- Fixed: a special's open row said only "Edit" and a beast's "Edit entry", where the others say
  Edit item, Edit skill, Edit spell, Edit list. They read Edit special and Edit beast.

## Not fixed (why)

- Not fixed: the Bestiary on a phone has a line holding only the sort button, then a line holding
  only Show archived. William took its Kind filter away (26 Nov 2026), so nothing else sits there;
  moving the button into the Show archived line means a new slot in `ReferencePage` for one page.
- Not fixed: the workshop's nav pills say Items and Beasts while the pages they open are titled
  Wargear and Bestiary. The pill names are the workshop's documented nav (CLAUDE.md, "The
  workshop"), so it is William's call which name wins.
- Not fixed: a phone's top bar cuts long page titles ("Dramatis person...", "Search everythin...")
  at 360 px beside its three icon keys. It is the shell's top bar, outside this audit's files.
- Not fixed: a skill group's open row gives every skill its own iron Edit skill key, a column of
  plates down a long group. Quieter (ghost) keys would read better, but Forge sets the secondary
  key for those; left for William.
- Not fixed: `ReferenceDetail` now imports `RuleTableView` from `items/components/ItemRuleBlock`,
  which imports `RuleBlock` back: a harmless import cycle (both used only at render). Moving
  `RuleTableView` into `features/reference` would touch battles, warbands and scenarios files that
  other auditors are editing tonight; worth doing as a refactor later.
- Not fixed: the item form's price preview (`PriceRowsField`) is a catalogue edit form, which
  another agent is reworking; only its join changed so it drops a blank who line.
- Not checked against William: the Warband lists' Grade column repeats the grade a Mordheim
  setting's name already carries ("Mordheim 1a", "1a").

## For the data auditors

- "Hired Sword - Arabian Merchant", "Hired Sword - Cathayan Merchant", "Hired Sword - Dwarf Troll
  Slayer" and the other hired swords' own skill groups have no `learn_note`, so Who learns and
  Search everything read "Not available for anyone". William's 1 Dec rule wants each to carry its
  note ("Reaper only").
- Specials: "Blind in One Eye" and "Blinded in One Eye" both list as Injury banes; "Hardened" is
  both an Injury and a Trait.
- The Bear's Animal rule reads "Animals never gain experience" (no full stop); its Trained rule is
  named "Trained (Mutiny in Marienburg)", a setting where other own rules name the fighter.
- Bandits are listed in the Bestiary as a creature.
- Belandysh's description holds Tol'Agath's profile and "You need to add Tol'Agath's profile
  yourself: a hire holds only his own." (the import's note, by William's 1 Dec call), and his Who
  can hire shows both the server's type list and the book's sentence saying the same thing.
- The Arabian Merchant's Haggle reads "Once per post-battle sequence, minimum cost 1gc. The
  warrior may deduct 2D6 gold crowns ... (to a minimum cost of 1gc) once per post-battle
  sequence.": the first sentence is a stray summary.
- Mercenaries' equipment list note ends on a colon ("The following lists are used by Mercenary
  warbands to pick their weapons:").
