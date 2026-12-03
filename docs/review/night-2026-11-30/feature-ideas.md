# Feature ideas (night of 30 Nov 2026)

Ideas for what to build next, from the rules of the game and from what the app already does. Nothing here is built. Each idea says what it is, why a group would use it, and roughly how it would work in our code. They are ranked by how much I think they would help a group at the table, against the work.

Already in the app, so not proposed: the live battle screen with statuses and the rout test strip, the Aftermath, rare searches, scenarios and the random draw, encampments, locations, bounties, trades, the chronicle and pivotal moments, the workshop, offline reads. Tonight's branch adds the campaign map and 3D dice.

## The short list

| # | Idea | Why | Size | Status |
| --- | --- | --- | --- | --- |
| 1 | Underdog experience | A rulebook rule players forget, and the server already knows both ratings | Small | Built, 2 Dec 2026 |
| 2 | Map-driven campaign turns | Makes the new map the heart of a campaign, as the site William likes does | Large | Not started |
| 3 | Printable roster | Every group still wants paper at the table | Small | Built, 2 Dec 2026 |
| 4 | Season standings and awards | Gives a campaign an ending and something to talk about | Medium | Not started |
| 5 | Random happenings in battle | The Town Cryer D66 table makes games memorable, and we have the dice | Medium | Built, 2 Dec 2026 |
| 6 | Hero memorial (Hall of the Fallen) | Turns a hero's death into a story, from data we already keep | Small | Built, 2 Dec 2026 |
| 7 | Who plays whom | Fair pairings by rating and games played, and a nudge for the player falling behind | Medium | Built, 3 Dec 2026 |
| 8 | Push notifications | "It's your turn", "battle invite", "bounty claimed" reach a closed app | Medium | Built, 2 Dec 2026 |
| 9 | Warband health check | One panel listing what's off: over the hero cap, wizards in armour, pending picks | Small | Built, 2 Dec 2026 |
| 10 | Campaign newsletter | A shareable recap of the week's battles from the chronicle | Medium | Not started |
| 11 | Badges | Small honours a warband, a unit or a player earns from what happens in the campaign | Medium | Built as unit accolades, 3 Dec 2026 |

## 1. Underdog experience

**What.** The rulebook gives the warband with the lower rating bonus experience after a battle, by how far behind it was: +1 at 51 to 75 points below, up to +5 at 301 or more. (Check the book's exact table before building; groups also house-rule it.)

**Why.** It's the rule most groups forget, and it keeps a losing warband in the campaign. Both ratings are known when the battle starts.

**How.** The server works out the bonus from the ratings stored at the start, and the Experience step suggests it on the leader, as it suggests "survived" today. It's a suggestion the player can change ("a guide, not a gatekeeper"). A campaign setting turns it off for groups that don't use it. Multiplayer: compare with the highest-rated warband in the game.

## 2. Map-driven campaign turns

**What.** Tonight's map shows districts, their connections and who holds them. The next step makes it drive play, as the map campaigns in Empire in Flames and the site you showed do:
- a battle is fought *at* a district (picked when starting a battle, or drawn);
- the winner may take the district;
- a district's advantages show in the Aftermath where they apply ("Abundance of Wyrdstone: +1D3 shards");
- moving across the map follows the connections ("passes through this location to reach the battle").

**Why.** It gives a campaign a goal beyond rating, and fights over territory create rivalries.

**How.** `Battle.district` (optional), a "Take this district" choice for the winner in After the battle, and advantages shown as reminders (read, never applied, like encampments, unless you want income applied). Income at the Aftermath could follow later.

## 3. Printable roster

**What.** A print view of the warband sheet: profiles, kit, skills, injuries, XP boxes, and the warband's rules on a second page. It fits A4 and Letter and uses no colour.

**Why.** Players still put paper beside the table, and other groups' organisers ask for lists.

**How.** One route with `@media print` styles reading the same sheet query. No backend work. A "Print" item in the warband's ⋯ menu.

## 4. Season standings and awards

**What.** A Standings page: wins, losses, rating, campaign points if on, games played. At the campaign's end, awards from the data we keep, for example:
- most out of actions;
- richest warband;
- the hero with the most advances;
- the deadliest hired sword;
- "survived the most serious injuries".

**Why.** Campaigns fizzle out. An end with awards gives groups a reason to finish, and the chronicle already has the stories.

**How.** Server-side aggregates (one query each, budgeted), an End campaign action for the owner that freezes the standings, and an awards card on the overview.

## 5. Random happenings in battle

**What.** An optional table rolled at the start of each turn, the Town Cryer D66 "Random Happenings" kind: a swarm of rats, a sudden fog, a ghostly apparition. It's shown in the battle's round sheet with the 3D dice.

**Why.** It's fun at the table, and our dice and charts already do this shape of thing.

**How.** It's a `CampaignChart` the battle screen rolls when the campaign switches it on. Nothing is applied, as with the other charts. The book table needs entering as data.

## 6. Hero memorial (Hall of the Fallen)

**What.** When a hero dies, his card becomes a memorial in a Fallen tab: battles fought, kills, advances, injuries and how he died ("Slain by Grukk the Ogre at Battle 7, Middle Bridge").

**Why.** The deaths are the story of a Mordheim campaign. We already keep all this per unit and drop it when he dies.

**How.** A read-only view of dead units with their advances, out-of-action and injury history, plus the battle that killed him from the Dead result's `BattleKill`. Frontend only, plus one list endpoint.

## 7. Who plays whom

**What.** A suggestion of fair games this week: warbands close in rating, who haven't fought each other recently, and anyone who has played fewer games than the rest.

**Why.** Organisers juggle this in a group chat. Fair pairings keep weaker warbands in the campaign.

**How.** The server ranks pairs by rating gap and recency from battles we already hold. A card on the overview, with Start a battle prefilled from it.

**Built** (3 Dec 2026), in Start a battle rather than on the overview, as William asked: "Who plays who could be good as a button/view in the battle modal when initiating one. It should take everyone into account and consider multiplayer battles as well." See CLAUDE.md, "Who plays whom".

## 8. Push notifications

**What.** Phone notifications for battle invites, "your turn", a bounty claim on your hero, and a trade offer, for the installed app, with an on/off per kind in Account.

**Why.** Today a player only sees these with the app open, and the realtime channel can't reach a closed one.

**How.** Web Push with VAPID keys. The service worker is already there. Sending goes through the same after-commit path as Pusher, in the background. It needs new environment secrets on Render, so this one waits for you.

## 9. Warband health check

**What.** One panel on the warband page: everything that's off, with a link to each, for example:
- over the hero cap or over the warband size;
- a wizard in armour;
- skills still to choose;
- hired swords whose upkeep is due;
- a henchman with no name.

**Why.** These warnings exist but are scattered across cards, and a player preparing for a game wants one place to check.

**How.** The server already returns these warnings. Collect them in the sheet payload and show one collapsible card. Small.

## 10. Campaign newsletter

**What.** A weekly recap page built from the chronicle and pivotal moments, shareable as a link or copied into the group chat: results, deaths, big buys and bounties.

**Why.** Groups love a narrative, and the data is already written in the server's words.

**How.** One page over the chronicle's data, grouped by week, with a Copy as text button. A public share link would need a token, so it's optional.

## 11. Badges

Added 2 Dec 2026 at William's request.

**What.** Small honours earned from what happens in the campaign. Each is a name, an icon and one line saying how it was earned. For example:

| Earned by | Badges |
| --- | --- |
| A unit | **First blood** (the campaign's first out of action), **Giant slayer** (took out a Large model), **Survivor** (lived through three serious injuries), **Veteran** (ten battles fought), **Deadeye** (five out of actions in one battle) |
| A warband | **Underdog** (won a battle with the underdog bonus), **Bounty hunter** (claimed a bounty), **Landlord** (held three encampments or districts at once), **Rich** (1,000 gc at once) |
| A player | **Host** (started ten battles), **Good sport** (finished every post battle) |

**Why.** It gives players something to chase between battles and to talk about at the table. It suits Season standings and awards (4) and the Hall of the Fallen, whose memorials could show a fallen hero's badges.

**How.**
- **Rules in code:** a registry of badges, each a rule over data we already keep (battle kills, serious injuries, the ledger, encampments, the map, bounties), in the server's words.
- **Stored when earned:** checked at the moments that can earn one (finalise, a locked post battle step, a claim paid, a district or encampment taken) and stored with when and where it was earned, so a later edit doesn't take it away silently.
- **Shown:**
  - a unit's badges on his card, beside Kills and Advances;
  - a warband's on its page;
  - every new one as a chronicle line ("Aldric earned Giant slayer at Battle 7.");
  - a push notification, if the player wants one.
- **A campaign setting** turns badges off for groups that don't want them.

**To decide:**
- which badges to start with;
- whether a badge can be lost (stored once earned, or worked out afresh each time);
- whether groups can write their own.

**Built** (3 Dec 2026) as unit accolades, units only (William: "Badges as well i want to do but just for units"): 17 battle accolades that are also the battle's pivotal moments, 11 campaign accolades written once, struck medals with ribbons on the unit cards and the Hall of the Fallen, a chronicle line each and a setting to turn them off. The plan and William's answers are `docs/plans/accolades.md`; see CLAUDE.md, "Accolades". Warband and player badges, push notifications for them and groups' own badges were not taken up.

## Smaller ideas

- **Rout test helper in the round sheet:** the strip already counts. Add the leader's Ld, the dice to roll, and "Rout: the game ends" when it fails.
- **Exploration multiples reminder:** when the dice show a double or triple, link the multiples chart entry.
- **A "Dramatis persona available" draw:** some books have personae turn up by roll; a chart and a button.
- **Elf/Skaven-style "rare item search by hero":** show each hero's own bonus beside the searcher picker.
- **Battle replay:** a timeline of the battle's events (kills, statuses, rounds) after it ends. We keep the events already.
