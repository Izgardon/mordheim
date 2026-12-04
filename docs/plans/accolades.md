# Unit accolades (plan)

Badges a unit earns in battle and over a campaign. William, 3 Dec 2026: "Badges as well i want to do but just for units". **Built 3 Dec 2026** (see CLAUDE.md, "Accolades"); William's answers are at the end, then the readings the build settled where the plan left room.

## William's rules (3 Dec 2026)

- **Units only:** heroes, hired swords, dramatis personae, and each henchman as himself (shown on his line in the group).
- **Rarer:** "i want to make things a bit rarer."
- **Each battle accolade is also a pivotal moment**, so the two are linked: the moment names the accolade, and the accolade opens its battle.
- **Only enemies count:** taking out units of other warbands, their temporary units included, never neutral groups or creatures ("just not 'other groups'").
- **Only battles played in the app** count towards campaign accolades: never a reported result ("it shouldnt ever use pure recorded battles for any increment").
- **At most one of each per battle;** a unit can earn the same accolade again in later battles (×2, ×3).
- **New battles only:** battles that ended before this ships award nothing.
- **Styled as proper badges,** each with its own icon and look, on the collapsed card and the open card alike.

## Battle accolades

At most one of each per unit per battle. Where two are tiers of one feat, the higher replaces the lower for that battle.

| Accolade | Earned by | Icon (game-icons) | Tier |
| --- | --- | --- | --- |
| **First Blood** | The battle's first enemy taken out of action, in round 1 (one unit per battle at most) | `GiBloodySword` | Bronze |
| **Rampage** | 3 enemies out of action in one battle, any means | `GiSwordsPower` | Silver |
| **Massacre** | 5 enemies out of action in one battle (replaces Rampage) | `GiTripleSkulls` | Gold |
| **Sharpshooter** | 2 enemies out of action by shooting in one battle | `GiArcheryTarget` | Silver |
| **Deadeye** | 4 enemies out of action by shooting in one battle (replaces Sharpshooter) | `GiBullseye` | Gold |
| **Spellslinger** | An enemy out of action by magic | `GiMagicSwirl` | Bronze |
| **Battlemage** | 3 enemies out of action by magic in one battle (replaces Spellslinger) | `GiFireball` | Gold |
| **Whirlwind** | 2 enemies out of action in melee in the same round | `GiWhirlwind` | Silver |
| **Volley** | 2 enemies out of action by shooting in the same round | `GiArrowCluster` | Silver |
| **Spellstorm** | 2 enemies out of action by magic in the same round | `GiLightningTrio` | Gold |
| **Shot and Steel** | One enemy out of action by shooting and another in melee, in the same round | `GiStrikingArrows` | Silver |
| **Giant Slayer** | A Large enemy out of action | `GiGiant` | Silver |
| **Kingslayer** | The enemy warband's leader out of action | `GiCrownedSkull` | Silver |
| **Spellbreaker** | An enemy wizard or priest out of action | `GiSpellBook` | Bronze |
| **Champion** (new, from the Carried the Fight moment) | 3+ enemies out of action and at least half of his warband's | `GiLaurelsTrophy` | Gold |
| **Last One Standing** | His warband won and he was its only unit not out of action at the end | `GiFlagObjective` | Gold |
| **Against All Odds** | The warband's leader, when his warband beat a warband rated 100 or more above it (ratings as the battle started) | `GiSlingshot` | Gold |

## Campaign accolades

Checked when a battle ends (after each player's post battle settles the kills that became Dead results) and when a bounty is paid. Counts use battles played in the app only.

| Accolade | Earned by | Icon | Tier | Repeats |
| --- | --- | --- | --- | --- |
| **Seasoned** | 5 battles fought | `GiCheckedShield` | Bronze | Once, replaced by Veteran |
| **Veteran** | 10 battles fought (replaces Seasoned) | `GiBattleGear` | Gold | Once |
| **Unscathed** | 5 battles in a row without being taken out of action | `GiShieldReflect` | Silver | Once per run of 5 |
| **Reaper** | 5 kills: enemies he took out who then rolled Dead | `GiScythe` | Gold | Once |
| **Avenger** | Killed (a Dead result) an enemy who had killed one of his own warband | `GiDrippingSword` | Silver | Once per enemy avenged |
| **Nemesis** | Took the same enemy out of action in 2 different battles | `GiAngryEyes` | Silver | Once per enemy |
| **Defied Death** | Lived through 3 serious injury rolls | `GiHeartBeats` | Silver | Once |
| **Battle-scarred** | Carries 3 injuries at once | `GiBandageRoll` | Bronze | Once |
| **Bounty Hunter** | His take-down earned a bounty | `GiWantedReward` | Silver | Once per bounty |
| **Wanted** | 3 battles with a bounty on his head without being taken out of action | `GiTargeted` | Silver | Once per bounty |
| **Gilded** | His kit is worth 500 gc or more at the items' prices, never what was paid (checked when a battle ends) | `GiOpenTreasureChest` | Gold | Once |

Dropped since the first list: Risen from the Ranks, and the old Defied Death (Survives Against the Odds). Survivor took the name Defied Death.

## The look

- **A badge:** an icon on a metal disc. Battle accolades are round medals and campaign accolades are shields, so the two read apart at a glance.
- **Rarity:** bronze, silver or gold, each with a light-theme and a dark-theme token.
- **Repeats:** "×3" on the badge's corner.
- **Collapsed card:** a row of small badges, icon only, gold first, up to four then "+N".
- **Open card:** the badges with their names.
- **Tapping one** opens a sheet saying what it is, and when and where each was earned, linked to the battle.
- **The Hall of the Fallen** memorial shows his badges.
- **A henchmen group's** collapsed card shows its members' badges together; its member lines show each man's own.

## How it would work

- **Data:** a `UnitAccolade` row per award: campaign, warband, the unit (hero, hired sword or henchman, keyed like `battle_kill`), the code, the battle, the pivotal moment it rides on, and when it was earned.
- **Rules:** one registry of rules (`apps/accolades/rules.py`) holding each code's name, line, group, tier, icon and test, in the server's words.
- **Battle accolades:** worked out from the battle's live kills and its out-of-action data, the same source as the pivotal moments. They are rebuilt whenever the moments are, so an undone take-down or a changed Dead result takes its accolade back. Each one is a pivotal moment kind of the same name.
- **Campaign accolades:** written once when earned. Veteran replaces Seasoned.
- **Reading:** unit payloads carry `accolades: [{code, count}]`, read with the unit's row (no query per unit). Names, lines, tiers and icons come from the server's registry, and the frontend maps each icon key to its component.
- **Chronicle:** every award is a chronicle line, e.g. "Aldric earned Giant Slayer at Battle 7."
- **Setting:** `CampaignSettings.accolades`, on by default, in Settings → Features.
- **New battles only:** a campaign keeps `accolades_from`, the moment the feature shipped (or its own start, for a newer campaign). Nothing is awarded for a battle that ended before it.

## The pivotal moments today

Some moments share an accolade's name but not its rule. Proposal: a moment that is also an accolade takes the accolade's rule and name, and the rest stay moments only.

| Moment now | Becomes |
| --- | --- |
| First Blood (the fight's first kill, any round) | First Blood, round 1 only |
| Giant Slayer | Giant Slayer (unchanged) |
| I don't believe in fairies (a wizard or priest taken out) | Spellbreaker |
| Sharpshooter / Spellslinger (a unit's 2nd shooting or magic kill) | Sharpshooter (2 shooting) then Deadeye (4); Spellslinger (1 magic) then Battlemage (3) |
| Carried the Fight | Champion (3+ and half his warband's) |
| Last One Standing | Last One Standing (unchanged) |
| Underdog (a winner 10% under on rating) | Against All Odds (the leader, beating a warband rated 100+ above) |
| Hero Slayer, Monster Hunter, Bloody Martyr, Untouched Triumph, Pyrrhic Victory, Wiped Out | Stay moments only |

## William's second round (3 Dec 2026)

- Deadeye and Battlemage get two levels rather than harder thresholds: Sharpshooter (2 shooting) then Deadeye (4); Spellslinger (1 magic) then Battlemage (3).
- Against All Odds is the leader's alone, when his warband beats one rated 100 or more above it.
- Wanted counts battles without being taken out of action, not battles survived.
- Gilded is kit worth 500 gc.
- Whirlwind gets a shooting one (Volley) and a magic one (Spellstorm), and there's one for a take-down by shooting and another in melee in the same round (Shot and Steel).
- The pivotal moments take the accolades' rules and names, once the above is in.

## William's third round (3 Dec 2026)

- **The look is A, struck medals:** cast metal with a raised rim and an embossed icon; battle accolades round, campaign accolades shields, bronze, silver or gold by tier (the mock-up: https://claude.ai/artifact/WV2Vtwki8QD5pjwa9nXbhr).
- **Champion and Whirlwind stay.**
- **The Repeats column stands.**
- **Gilded counts the items' prices, not what was paid** ("gilded should just be the items price not paid for price"): each item at its usual store price (its common row's cost, a dice part left out), a henchman's share of his group's kit counted for him.

Nothing is left open; the plan is ready to build.

## William's fourth round: the final look (3 Dec 2026)

- **One round medal for every accolade**, battle and campaign alike: no shield. The registry keeps `group` as data only.
- **A, struck medals with ribbons, aged**, slightly smaller than the first mock-up: the metal gives the tier; a ribbon above each says what it is for, its `theme` in the registry: kills red, shooting green, magic blue, endurance near-black, coin and bounties purple, each with a pale centre stripe. Tarnished gradients, grime and blotches, fine scratches, a rim worn bright, verdigris on bronze, the ribbon faded with a fraying notch, and blood on some, seeded by the accolade and its unit.
- **Collapsed card:** the small medals overlap in a stack, gold first, the first six then "+N". **Open card:** each medal with its name.

## William's fifth round: calmer, and hung from the card (4 Dec 2026)

"can we move the accolade badges on a simple unit profile so they kind of drape down from the top, they can be made smaller. also they are a bit too intense in terms of design, can we bring it back a bit as they look pixelated instead of clean, remove the blood and most scratches, just keep them slightly weathered"

- **Clean, slightly weathered:** no SVG filters (their noise was the pixelation), no blood, no grime. Shapes and gradients only: a soft tarnish at the edge, a rim worn bright in places, a faint verdigris on bronze, and one faint scratch on about half of them, still seeded by the accolade and its unit.
- **Collapsed card:** the medals hang on long ribbons from the card's top edge, in its head between the name and the buttons, smaller and overlapping a little, gold first, six then "+N", one button opening them all. Under Advance ready, which sits across that edge, they hang just below it. A henchmen group's hangs its members' together.
- **Open card** ("And when unit card expanded can we show all medals in a line which are clickable which opens the bottom modal with title and description and number of times with history"): every medal in a line, no "+N", each opening its own sheet (a popover on the web): the accolade's name, its line, "Earned 3 times" and each time's battle, linked, and date. A henchman's line in an open group, and a memorial, show the same.

## Readings the build settled

Where the plan left room, the build took the reading closest to William's words. Each is a question he may want to answer.

- **There can be only one** (a leader takes out a leader) isn't in the moments table. It stays a moment only, so a leader taking out the enemy leader shows both it and Kingslayer.
- **The "new battles only" window covers the counts too:** every campaign accolade counts only battles that ended from `accolades_from` on (Seasoned's five, Reaper's five kills, the earlier kill Avenger answers), so an old campaign starts its counts afresh.
- **Every take-down counts** for the tallies, whether tapped in the fight or added after it; the same-turn ones (Whirlwind, Volley, Spellstorm, Shot and Steel) and First Blood need its turn. Champion's "half of his warband's" is half of the enemies his warband took out in that battle. Shot and Steel's ribbon is shooting's, Spellbreaker's magic's, Last One Standing's and Against All Odds' endurance's.
- **Against All Odds** needs his warband's leader (the battle roster's) to have fought in it, and both warbands' ratings as the battle started; a battle without them awards none.
- **Unscathed:** each five in a row is one, so ten in a row is two; going out of action starts the count again.
- **Defied Death** counts the battles whose post battle rolled him a serious injury he lived through, once a battle (Multiple Injuries' extra rolls don't add).
- **Battle-scarred** counts his specials of the injury category, however they came; henchmen carry none, so it is for heroes and hired swords.
- **Gilded:** an item with no common row counts at its least rare priced row's cost; a dead unit earns no Gilded.
- **Nemesis and Avenger** need an enemy who is one of a warband's own rows: a battle's own units are named afresh each battle.
- **The dead still earn** what counts from before they fell (a take-down rolled Dead after his death still counts towards Reaper), Gilded aside.
- **Bounty Hunter** needs the paid claim to name a battle played in the app since accolades began; a claim with no battle gives none. **Wanted** is for heroes, the only units a bounty is put on.
- **Written once means never taken back:** a Dead result undone after Reaper was written leaves Reaper; a battle accolade goes with its moment, so it does follow an undone take-down.
- **With accolades off** nothing new is awarded and the medals are hidden; the moments still follow the accolades' rules.
- **A henchmen group's open card** holds no medals of its own: each member's line holds his.
- **The collapsed stack is one button** (its overlapping medals are too small to tap apart) opening them all, each with when and where; an open card's medals open one each.
- **Mock-up:** https://claude.ai/artifact/WV2Vtwki8QD5pjwa9nXbhr
