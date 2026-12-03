# Unit accolades (plan)

Badges a unit earns in battle and over a campaign. William, 3 Dec 2026: "Badges as well i want to do but just for units". Nothing here is built yet. The open questions are at the end.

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
| **Deadeye** | 4 enemies out of action by shooting in one battle | `GiArcheryTarget` | Gold |
| **Battlemage** | 3 enemies out of action by magic in one battle | `GiFireball` | Gold |
| **Whirlwind** (new) | 2 enemies out of action in melee in the same round | `GiWhirlwind` | Silver |
| **Giant Slayer** | A Large enemy out of action | `GiGiant` | Silver |
| **Kingslayer** | The enemy warband's leader out of action | `GiCrownedSkull` | Silver |
| **Spellbreaker** | An enemy wizard or priest out of action | `GiMagicSwirl` | Bronze |
| **Champion** (new, from the Carried the Fight moment) | 3+ enemies out of action and at least half of his warband's | `GiLaurelsTrophy` | Gold |
| **Last One Standing** | His warband won and he was its only unit not out of action at the end | `GiFlagObjective` | Gold |
| **Against All Odds** | Fought in a win where his warband earned the underdog bonus (51+ rating behind) | `GiSlingshot` | Silver |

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
| **Wanted** | Survived 3 battles with a bounty on his head | `GiTargeted` | Silver | Once per bounty |
| **Gilded** | The richest unit in the campaign: his kit worth the most, by what was paid for it | `GiOpenTreasureChest` | Gold | A title (see questions) |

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
| Sharpshooter / Spellslinger (a unit's 2nd shooting or magic kill) | Deadeye (4) / Battlemage (3) |
| Carried the Fight | Champion (3+ and half his warband's) |
| Last One Standing | Last One Standing (unchanged) |
| Underdog (a winner 10% under on rating) | Against All Odds (the underdog XP's 51+ gap) |
| Hero Slayer, Monster Hunter, Bloody Martyr, Untouched Triumph, Pyrrhic Victory, Wiped Out | Stay moments only |

## Questions for William

1. **Wanted:** 2 battles or 3 with a bounty on his head? The plan says 3, to keep it rare.
2. **Gilded:** a title that moves to whoever is richest after each battle, or a badge kept once earned? And is "worth" what was paid for his kit, as the plan says?
3. **The moments above:** take the accolade's rule where the two share a name (First Blood in round 1 only, Spellbreaker in place of "I don't believe in fairies", and so on)?
4. **Repeats:** are the "Repeats" column's answers right?
5. **The new ones:** keep Whirlwind and Champion?
6. **The look:** do round medals for battle and shields for campaign, in bronze, silver and gold, suit?
