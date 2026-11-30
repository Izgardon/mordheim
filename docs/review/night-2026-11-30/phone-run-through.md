# Phone run-through, night of 30 Nov 2026

Branch `night/phoneqa` (from `main` at 4b1b4f80). The desktop run-through and logic bugs were another
agent's; this pass owned what only a phone shows: layout, overflow, tap targets, sheets, sticky bars, safe
areas, truncation.

## How it was run

- The demo campaign (`seed_all`, `seed_demo_campaign`) on a worktree's own database, the app from
  `scripts/cloud/dev.sh` (runserver and Vite), driven by Playwright with its device profiles: **iPhone 13**
  (390 × 664), **iPhone SE** (the 1st-generation profile, 320 × 568: the narrowest phone we are likely to meet)
  and **Pixel 7** (412 × 839). A second player always played from a context of his own.
- On every page and sheet opened: horizontal overflow (`scrollWidth` against the viewport), elements wider than
  the screen, controls under 36 px both ways or under 30 px tall, console errors and 5xx answers, and a
  screenshot read by eye. Font sizes of every field were checked against the 16 px rule.
- Not covered: the real iOS keyboard (`use-keyboard-frame`; Playwright cannot raise one), the installed app's
  safe areas on a real notch (checked in code, see the toast fix), realtime (no soketi in a cloud session:
  the second player's screens were reloaded), and real Safari or Chrome on a device.

## Flows covered

| Flow | Devices | Result |
| --- | --- | --- |
| Sign in, Home (Campaigns, Workshop), create a campaign (sheet, grade presets, settings) | 13, SE | Works |
| Workshop: New warband sheet, type picker, the workshop warband page | 13 | Works |
| Overview: readiness pills, Start the campaign banner and its confirm, Campaign rules and Scenarios links, standings | 13, SE, Pixel 7 | Fixed two narrow-phone layout bugs |
| Warband page: roster cards closed and open, Kills and Advances badges and their sheets, pending picks ("Skill to choose" opening the card on its picker) | 13 | Works |
| Add hero and Add group as bottom sheets: Recruit as, the kit, the tally, member names per model | 13 | Works |
| Unit Edit form (more than 8 inputs: Discard changes? asked) | 13 | Fixed small taps |
| Store and basket (Get, price, Add to basket, Buy all), hire drawer and the hire dialog stacked on it | 13, SE | Works |
| Two-player battle: start with Random scenario, invitation, Read the scenario, accept, pre-battle (Edit stats, pre-battle rolls), Ready, Start battle | 13, SE, Pixel 7 | Fixed the Ready bar gap and the Roll taps |
| Battle: status cycle, wounds, Kill sheet (group member pick), toast Undo, feed Undo, Next round and the opponent's Agree sheet, the opponent's side (view only), Rules, Melee, Dice, Ranged and Menu sheets, End my battle (won and lost) | 13, SE, Pixel 7 | Fixed four tap and overlay problems |
| Results banner and Who won? sheet | Pixel 7 | Fixed its wording |
| Aftermath: step chips, injuries typed in, Lock in confirm, read-only step after Next, XP advances (2D6, the D6 follow-up, WS or BS pick, Undo), Explore typed in, Read and roll sheet, Finish with its upkeep line | 13 | Fixed small taps |
| After the battle card, camp's Sell, Veterans (2D6, group pick, Add new) | 13 | Fixed small taps |
| Warband Battles tab and a battle's notes in place | 13 | Works |
| Settings: join code, Players, Battles (Change result sheet), Your warband | 13 | Works |
| House rules: Category filter, open in place, Common rules sheet grouped by Items and Battle | 13 | Works |
| Encampments, Trade locations, Campaign rules (charts), Scenarios | 13 | Works (see friction) |
| Reference pages: search line, filter line dropdowns, SortMenu, an item opened in place; Warband lists | 13, SE | Fixed the squashed search |
| Search everything, the dice roller, chat, notifications, the Reference and Settings sheets, Account → Appearance (light mode) | 13, SE | Fixed Show all; light mode looked right |

No page overflowed horizontally on any of the three phones, no console errors or server errors were seen, and
every field read at 16 px.

## Fixed (each its own commit on `night/phoneqa`)

Ranked by how much they matter at the table.

1. **f7668848 Reference pages: buttons drop under the search instead of squashing it.** Warband lists' Import a
   list and Add new left its search box 24 px wide on an iPhone 13 ("Search war"), 0 on an SE. The page's
   buttons now wrap under the box, at the right, when beside it they would leave it under 10rem
   (`ReferenceFilters.tsx`). Before/after: `fixes/01-search-before-13.png`, `01-search-after-13.png`.
2. **299b2884 Pre-battle: the Ready bar sits on the battle tools bar.** The fixed footer stood at 4.5rem while
   the tools bar is 3.75rem, so a 12 px strip of the unit list scrolled through between them. Measured after:
   footer bottom 604, bar top 604. `fixes/02-prebattle-gap-before.png`, `-after.png`.
3. **4abed70a Battle: a henchman tile's wound steps are 40 px tall** (were 32 × 28, the smallest taps on the
   screen used most). They stay 28 px wide so three tiles still fit across a phone, and take taps 4 px either
   side. `fixes/03-member-wounds-before.png`, `-after.png`, `-after-se.png`.
4. **d45ce1c2 Toasts below the notch in the installed iPhone app, with taller buttons** (test:
   `components/ui/toaster.test.tsx`, failing before). The installed app draws under the status bar
   (black-translucent) and sonner put a top toast 16 px from the screen's edge, under the clock and the notch;
   its offset now adds `env(safe-area-inset-top)`. A toast's Undo (a kill's) was 24 px tall and is 36.
5. **c5de14cb Battle feed: Undo takes taps across its line.** A 28 × 16 px word; its tap area now reaches its
   line's edges and 8 px either side, never the next line's Undo (checked with `elementFromPoint`).
6. **fcb96e86 Aftermath: an advance's Undo and its WS or BS pick are buttons.** Undo was a 31 × 16 px word (the
   Injuries step's is a 36 px button) and WS/BS 28 px tall. `fixes/05-xp-undo-before.png`, `-after.png`.
7. **38870427 Pre-battle rolls: Roll is a button** (a 40 × 16 px word beside its dice, now the aftermath's 36 px
   button). `fixes/11-prebattle-roll-after.png`.
8. **a9dfc598 Warband page: a resource's steps and the aftermath link are 40 px taps.** Wyrdstone's minus, plus
   and ⋯ were 32 px (the web keeps 32); After the battle's View the aftermath a 20 px line, now a 40 px tap
   without moving the card. `fixes/06-*.png`.
9. **f663fbb2 Unit Edit form: caster picks and the skill-to-choose cross.** Caster pills 28 → 36 px tall on a
   phone; the cross 28 → 32 px as the chips' other crosses. `fixes/10-edit-before.png`, `-after.png`.
10. **ce6bb156 Search everything: Show all is a 40 px tap** (was 20 px). `fixes/07-search-*.png`.
11. **721ca630 Overview on a narrow phone: the totals' labels read whole.** Under 360 px they were cut to
    BATTL…, KILL…, WYRDSTO…, LO…; their icons go there. `fixes/08-overview-stats-*.png`.
12. **2fb6d160 Overview links on a narrow phone:** Campaign rules ran into its arrow under 360 px; it may take
    two lines there. `fixes/09-links-*.png`.
13. **a2a0007f Results banner wording** (test in `ResultsBanner.test.tsx`, failing before; a small logic slip
    reached on the phone): it said the battle ends "once the results are confirmed and every aftermath is
    done", which has not been so since 29 Nov; it now says the battle ends once you confirm.

The screenshot pairs are in `/tmp/claude-0/phoneqa/fixes/` (not in the repo).

## Open (not fixed), ranked

1. **Read and roll opens the roller on the top bar's dice count.** A Corpse says "Roll a D6" but the panel
   offered "Roll 2D6" because the shared roller kept 2 dice from earlier. A player rolling straight away rolls
   the wrong dice. Left: the roller's state is shared on purpose (William, 28 Nov) and the place's text is
   prose, so presetting the dice is a product call. Question below.
2. **The battle's Jump button floats over the cards' right edge** (Kill buttons and the notes button pass under
   it while scrolling; the list's end has room to clear it). Not a bug, but a mis-tap risk at the table.
3. **Phone confirm dialogs keep small right-aligned buttons** (`DialogFooter` on a phone: Not yet / Lock in,
   Keep editing / Discard, Cancel / Start the campaign), while the sheets with their own footers (Start a
   battle, Add hero, Who won?) use full-width buttons. Deliberate in `dialog.tsx`, so left; the Lock in prompts
   are the ones used most.
4. **Chat's remove buttons are 24 px** beside each name. Behind a confirm, so left.
5. **Settings → Battles' End the fight and Cancel, Players' Make owner and Remove** are about 32 px tall;
   manager-only and confirmed, so left.
6. **Three date formats:** "Nov 30, 2026" (Settings, a running battle), "30/11/26" (Ended battles, from the
   server), "11/30/2026" (the warband's Battles tab, the device's locale). Not phone-only; for the desktop pass
   or William.
7. **Arm Wound's "Roll again: 1 = Severe arm wound…"** offers no dice for the second roll in Injuries. Rule
   text by the principle ("edge cases are rule text"), noted only.
8. **Common rules sheet has no close cross** (it has Cancel); every other sheet seen has one.
9. **Encampments' and Trade locations' search boxes** are 36 px with no icon, unlike the reference pages'
   44 px boxes; their Add is about 32 px. Manager pages; left.
10. **The store on an iPhone SE** shows only three rows: the basket footer takes about a third of the sheet.

## Friction and questions for William

- Should Read and roll start the roller on one die (or what the place's text names), rather than where the top
  bar's roller was left?
- On a phone, should confirms (Lock in your injuries?, Discard changes?) use the full-width buttons the other
  sheets use? It would make Lock in, the aftermath's most-tapped confirm, a thumb-sized target.
- Should the battle's Jump button hide while scrolling, or sit left of the Kill column?
- Which date format everywhere?

## Screenshots

At the device's own scale (`/tmp/claude-0/phoneqa/final/`):

- `01-overview-iphone13.png`, `01-overview-pixel7.png`: the overview with the fixed links.
- `02-after-the-battle-iphone13.png`: the warband page's After the battle card and camp.
- `03-prebattle-iphone13.png`: pre-battle with a pre-battle roll and the Ready bar on the tools bar.
- `04-battle-iphone13.png`: the battle screen after a kill (feed Undo, Kill count).
- `05-log-a-kill-iphone13.png`: the Log a kill sheet with a henchman picked.
- `06-add-group-sheet-iphone13.png`: Add a group with a name field per model.
- `07-aftermath-xp-read-only-iphone13.png`: the Experience step locked in, read only.
- `08-store-iphone13.png`: the store sheet with an item open and the basket.
- `09-wargear-sort-iphone13.png`: Wargear's filter line and the phone's sort menu.

## Gates

`bash scripts/cloud/gate-frontend.sh` on the last code commit (f663fbb2): typecheck, lint, format, build ok;
vitest 392 files, 2062 tests passed; status 0. No backend file was touched, so the backend gate was not run.
