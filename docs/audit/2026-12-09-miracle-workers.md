# Miracle workers and battle wizards (9 Dec 2026)

William asked (8 Dec 2026): "get the priests from Mutiny in Marienburg and the wizards from Annual. We should already
have all their spells in, then they get their own skill groups as well. They replace heroes, which we have logic for."
Then: "They aren't free though, priests have a price, wizards do too."

## What went in

Nineteen hired swords in `backend/apps/hirelings/data/hired-swords.json`, each a hero in all but his card: his book
price as a gold fee, no upkeep, `hero_place` (the heroes' cap counts him, the hired swords' doesn't, and at a full
cap the hire offers a hero to let go), 12 starting experience (`starting_xp`), rating 5 (a hero's: 5 and his XP),
caster Priest or Wizard with his lore, a ceremonial dagger, and his own skill group named as the book names it.

**Mutiny in Marienburg's Miracle Workers** (pp. 215-224), setting `mutiny-in-marienburg`, each with the shared
**Miracle Worker** rule (how a priest is hired and prays, one per warband, the holy tome, the priests' equipment list):

| Priest | gc | Lore | Skill lists | Group (its skills) |
| --- | --- | --- | --- | --- |
| Mariner-Priest of Manann | 40 | Prayers of Manann | Combat, Academic, Speed | Marks of Manann (One with the Sea, Webbed) |
| Priest of Mathlann (Elf, +1 M, -1 T) | 40 | Prayers of Manann | Combat, Academic, Speed | Marks of Manann |
| Priest of Morr (Mutiny in Marienburg) | 35 | Prayers of Morr | Academic, Speed | Marks of Morr (Augur, Haunted Mien) |
| War-Priestess of Myrmidia | 40 | Prayers of Myrmidia | Combat, Academic, Strength | Marks of Myrmidia (Oracle, Eagle Friend) |
| Trickster-Priest of Ranald | 55 | Prayers of Ranald | Shooting, Academic, Speed | Marks of Ranald (Ranald's Luck, Cat Friend) |
| Priestess of Shallya | 50 | Prayers of Shallya | Academic | Marks of Shallya (Healing Hands, Tranquil Aura) |
| Warrior-Priest of Sigmar (Mutiny in Marienburg) | 40 | Prayers of Sigmar | Combat, Academic, Strength | Marks of Sigmar (Enlightened) |
| Nature-Priest of Taal | 45 | Prayers of Taal | Combat, Academic, Strength, Speed | Marks of Taal (Tranquil Fauna, Enlivened Flora) |
| Wolf-Priest of Ulric (Mutiny in Marienburg) | 60 | Prayers of Ulric (Mutiny in Marienburg) | Combat, Academic, Strength, Speed | Marks of Ulric (Son of Ulric, Wolf Friend) |
| Priest of Verena | 45 | Prayers of Verena | Academic | Marks of Verena (Librarian, Owl Friend) |
| War-Priest of Solkan | 45 | Prayers of Verena | Strength | Marks of Solkan (Witch-finder, Inquisitor) |

**The Marienburg Annual's battle wizards** (pp. 21-38), setting `marienburg-annual`, each with the shared **Battle
Wizard** rule (hiring, one per warband, leaving if another caster joins, never the leader, armour, attributes, books
of magic, the miscast chart, perfect castings, Enduring spells, the wizards' equipment list), our Wizard, and his
college's cantrip as a rule of his own. Each group also holds **Pacification** (the Guarding the Peace plot's
attribute, its D6 chart in its text).

| Wizard | gc | Lore | Skill lists | Group (its skills) |
| --- | --- | --- | --- | --- |
| White Wizard | 50 | Lore of Light (Colleges of Magic) | Academic, Speed | Attributes of Hysh (Shem's Burning Gaze, A Light in the Darkness) |
| Gold Wizard | 55 | Lore of Metal (Colleges of Magic) | Academic, Shooting | Attributes of Chamon (Metalshifting, Lead to Gold) |
| Jade Wizard | 50 | Lore of Life (Colleges of Magic) | Academic, Speed | Attributes of Ghyran (Lifebloom, Regrow) |
| Celestial Wizard | 45 | Lore of Heavens (Colleges of Magic) | Academic | Attributes of Azyr (Celestial Folding, Reading the Stars) |
| Grey Wizard | 55 | Lore of Shadows (Colleges of Magic) | Academic, Combat, Speed | Attributes of Ulgu (Smoke and Mirrors, Steed of Shadows) |
| Amethyst Wizard | 35 | Lore of Death (Colleges of Magic) | Academic | Attributes of Shyish (Life Leeching, The Fate of Bjuna) |
| Bright Wizard | 45 | Lore of Fire (Colleges of Magic) | Combat, Academic, Strength | Attributes of Aqshy (Kindleflame, Flamesoul) |
| Amber Wizard | 45 | Lore of Beasts (Colleges of Magic) | Combat, Academic, Strength | Attributes of Ghur (Wildheart, Feral Soul) |

Every lore was already ours; nothing new was added to the spells. No mark or attribute matched one of our skills by
name, so all 36 are new, each in its hired sword's setting.

**Who may hire** (who-can lines; a warning, never a block): the humans group (and dwarfs or elves where the entry
says so), with the human Chaos warbands (Carnival, Court, Cult, Cursed Cavalcade, Disciples of Maldred, Khorne
Raiders, Marauders and, but for Manann's, the two Norse) and each entry's own exceptions shut out by type; Myrmidia's
by type and group (Marienburgers, Tileans, Amazons, Watchmen, Merchant Caravans), Ulric's the Middenheimers alone,
Mathlann's the elves. The wizards: humans (with elves, dwarfs or Sea Ghosts as named), never Witch Hunters, Sisters
of Sigmar or the Protectorate of Sigmar, and the White and Grey Wizards no Chaos warband either.

## What I decided, and what is left (questions)

1. **The hero's place is a flag, not a fee.** `hero_place` on the catalogue entry (copied onto the warband's
   hireling) makes a gold-fee hire count as a hero and offer a hero to let go, as `replaces_hero` did for a free one.
   The catalogue form has no switch for it yet, so a campaign's own entry can't set it. Want one?
2. **They are hired swords on the roster**, so they sit under Hired swords on a copper card reading "Hired sword",
   and keep their kit: the card offers no Loadout or Add item, so a priest can't buy from his equipment list in the
   app (the lists are in the Miracle Worker and Battle Wizard rules as text). Should a unit in a hero's place show and
   shop as a hero?
3. **Level-ups** follow the hired swords' table (the henchmen table unless the campaign sets one), not the heroes'.
   From 12 XP the next advance is at 14 either way, but they part later. Use the heroes' table for them?
4. **One entry per cult, not per aspect.** Olovald (Manann), Handrich and Gunndred (Ranald), and Rhya and Karog (Taal)
   have the same rules and are named in each hiring note. Mathlann (an elf, other stats) and Solkan (other skill
   lists and marks) are entries of their own. Stromfels has only a sidebar, no hiring rules, so no priest. Split any?
5. **Names.** Our Priest of Morr, Warrior Priest of Sigmar and Wolf Priest of Ulric (Town Cryer's) stay; the book's
   are suffixed "(Mutiny in Marienburg)". Replace the old ones instead?
6. **How many prayers a priest starts with.** The chapter doesn't say; he starts with one at random, as our Priest
   does. Right?
7. **The Priest of Morr's ceremonial scythe** (Strength +1, difficult to use, two-handed) matches none of our items by
   effect (our Scythe is two-handed alone, the Double-handed weapon +2 Strength), so his kit is his dagger and the
   scythe is in his strictures' text. An item of its own? The same for the **Wolf-Priest's wolf cloak** (a 6+ save,
   given as his save; our Wolfcloak is +1 against shooting) and the Annual's **Serpent Staff** (magically poisoned;
   ours is the Liche Priest's).
8. **War-Priests of Solkan and the strictures.** The book gives Verena's "only a sword" to "Priests of Verena"; I left
   it off Solkan's. Right?
9. **Followers of Chaos.** The Shallows Beasts, Slavers and the human pirates may hire priests as written (none is in
   our Chaos group). Shut any out?
10. **Shared texts.** Miracle Worker and Battle Wizard are new shared specials (`shared-specials.json`), each held by
    its eleven or eight. The miscast chart and the equipment lists ride in their text; a chart of the Annual's rules
    file instead?
11. **As printed:** the Amethyst Wizard's S2 T2 W2 and the Grey Wizard's BS4 are kept. The Amethyst's "Life Leeching"
    says he "may assign a wound to a warrior within 3"" (worded "give a wound"); does it heal one?
12. **Left out:** the Annual's Aspects of the Arcane (attributes for wizards of other lores) and its Books of Magic
    beyond the line in Battle Wizard. Wanted?
13. **A hired sword's own special skills now take his setting** when the seeder makes them (they had none, so they
    counted as Mordheim's and stayed in play everywhere): the 42 older hirelings' skills move to their owners'
    settings with them. Fine?
