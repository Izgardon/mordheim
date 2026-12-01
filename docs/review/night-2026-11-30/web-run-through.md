# Desktop run-through, night of 30 Nov 2026

A run-through of the app on a desktop browser (Chromium at 1360 × 900), driven by Playwright against a
fresh `seed_all` + `seed_demo_campaign` database, three or four players at once in separate browser
contexts. Branch `night/webqa`. Phone layouts were covered by another run and are not judged here.

Realtime does not run in a cloud session (no soketi), so the second player's page was reloaded where
realtime would have refreshed it; nothing below depends on that.

## What was run

| Flow | Result |
| --- | --- |
| Create a campaign with the Mutiny in Marienburg preset, and one with Mordheim (dictates nothing) | Works. Marienburg's 20 scenarios and Mordheim 1a's nine came out as CLAUDE.md says. |
| Join by code (two more players), Start the campaign | Works. |
| Raise from a list with a plot (Reiklanders, The Ten Great Families; Skaven, Poisoning the Well) | Works. |
| Recruit heroes from the list with kit; the blank-name refusal; a henchmen group with member names | Works ("Name is needed." under the field and under a blank member). |
| Store: rare search typed in (fail, Undo, another searcher, found), price dice typed, basket, Buy all; Their list from a hero's loadout | Works. Ledger and gold agree (`check_gold`). |
| Hire a hired sword (gold fee; a resource fee with no counter) | Works. |
| Workshop: a warband from a type, a list copied from the book, share codes, import the warband into a campaign by code (one Buy row "Imported …"), import the list into a campaign | Works. Book entries read only, no archive. |
| Template editor: Basics save, Fighters with the editor's warning | Works. |
| A two-player battle: invite, accept, prebattle roll line (Tarot Cards), Ready, Start, kills on heroes and a henchman, End my battle (won / lost), Confirm results | Works. |
| Aftermath: D66 injury Dead then Undo then Full Recovery (kill flag set and cleared, log line struck), henchman D6, lock prompts, Experience with a hero's 2D6 of 8 and its D6, a New skill, Lad's Got Talent with the lists picked, Explore with doubles, Read and roll panel, Finish (upkeep charged), After the battle card, Skill to choose on the card | Works. |
| Settings → Battles → Change result | Works; record, log line and pivotal moments follow. |
| Report a result and approve it from the bell | Works; see bug 4. |
| Camp: Veterans (2D6 typed, add to a group, veteran price), Sell twice (the `sold_again` warning) | Works. |
| Skip aftermath | Works (nothing applied, no upkeep). |
| House rules: categories, Common rules, Half Price Armour and Improved Shields in the store | Works; see bug 3 and question 2. |
| Scenarios page and the weighted random draw; Encampments (take, held by, warband pill); Trade locations (visit spends the trading action); campaign rules and charts modals | Works. |
| Reference pages (Wargear, Skills, Spells, Specials, Bestiary, Hired swords, Dramatis personae, Warband lists, Rules), their filters and column sorts; Search everything with `/` and Ctrl K | Works. |
| Dice roller, chat, bounties (post over budget warns, claim offered to others), trades (request, accept from the bell, offer, both accept) | Works. |
| Account page, light mode | Works. |
| The demo campaign: every page and every warband tab | No console errors and no 5xx anywhere in the run. |

## Bugs found and fixed

Each is its own signed commit with a test that fails before the fix.

1. **The results banner contradicted the 29 Nov rule** (`f4cef9e5`). The last player to finish read
   "the battle ends once the results are confirmed and every aftermath is done"; confirming ends it.
   `ResultsBanner.tsx`, test in `ResultsBanner.test.tsx`.
2. **An undone roll's log line was not struck through** (`996c0f81`). Serious injury and advance lines
   are built of `inline-flex` parts, which a `line-through` on the wrapper never reaches, so an undone
   "Dead" read as live in the Log tab. The strike now reaches every part. `StoryAndLogTabs.tsx`.
3. **House-rule item clones dropped a price row's setting** (`685924fe`). Half Price Armour and
   Improved Shields copied each `ItemAvailability` without `campaign_type`, so a price row another book
   prints would count in every campaign once the rule was on (William, 27 Nov 2026). No seeded armour
   or shield has such a row today, so it was latent. `apps/items/services.py`, test in
   `test_campaign_house_rules.py`.
4. **Answering a reported result left the answerer's pages stale** (`4758a263`). The last approval
   counts the battle on each warband's record, and the server's `warband.changed` skips the answering
   browser; the bell and the overview's card only refreshed the open and pending battles, so the
   approver's own warband page kept the old record (seen: 1–1 stayed until a reload). Both now mark
   the battle's warbands, the players (standings), the battles and the chronicle stale, as Change
   result does (`refreshAfterReportedAnswer`). Test in `useNotifications.test.tsx`; checked in the
   browser afterwards (1–1 → 1–2 with no reload).

## Not fixed: questions for William, most important first

1. **Robbed (and the other "apply by hand" injuries) don't say they are left to the player.** Robbed,
   Bitter Enmity, Sold to the Pits and Survives Against the Odds are `manual`: the app applies nothing,
   and the log says "(apply by hand)". The Injuries step shows only the book text ("all his weapons,
   armour and equipment are lost") beside results the app does apply (Dead, stat losses), so a player
   locks in Robbed and his hero still carries everything. Suggest one line on the card, "Apply this on
   his card.", or apply Robbed (items to nothing) for him.
2. **Half Price Armour halves the base price only, not the dice.** Steel Cloth 75 + D6×10 becomes
   38 + D6×10 (half would be 38 + D6×5); Insulation Robe 30 + 2D6 becomes 15 + 2D6. An even multiplier
   could be halved exactly; plain dice can't. Halve the multiplier where it is even, or leave it?
3. **Lad's Got Talent writes three log lines for one promotion**: "levelled up with a roll of 12 …
   The lad's got talent", "Recruited Jorg the Marksman" and "levelled up and gained Lad's Got Talent".
   "Recruited" reads as if he were hired. One line ("Jorg of Sharpshooters has got talent and joins
   the heroes", as the chronicle says)?
4. **Read and roll's dice roller starts on 2D6** whatever the place says ("Roll a D6" for the Shrine of
   Ranald). Start it on the place's first named dice?
5. **The name-taken message reads "My Ratmen is already in the catalogue: campaign. Edit it instead."**
   The source label ("campaign") stands where a type would; in a workshop it is your own list. Say
   "one of yours" / "the campaign's own"?
6. **Notification dates differ**: a battle result request shows "2026-11-30", a trade request "Nov 30,
   2026, 11:28 PM".
7. **The battle menu says "Post battle"** ("To your Post battle; others play on") where every other
   screen says Aftermath. Its test asserts the wording, so it may be deliberate.
8. **A trade location visit spends a trading action in one click**: the first hero is picked already,
   and Visit has no confirm. Fine if intended.
9. **Store on another player's warband** says "Buying for <their warband>" with Add item, though
   nothing can be bought there.
10. **Settings → Preset shows "None" while the presets list loads** (a slow first read), which looks
    like the campaign plays no preset for a moment.

## UX friction and data notes (smaller)

- The battle page nests a second `<main>` inside the desktop shell's `<main>` (two main landmarks).
- Dramatis personae: "Busty" Gwen's upkeep reads "-" (fee kind gold with no gold), Dark Emissary's
  "None"; data from the import.
- Marienburg's scenario list: "Last Orders! (Border Town Burning)" and "The Heist" have no summary.
- After a full page reload within 30 seconds of the last read, the persisted cache counts as fresh and
  the page can show the pre-reload numbers until it reads again (seen once for gold after a trade and
  once for a record). Not reproducible on demand; a real reload that soon after an action is rare.
- The Experience step locks with a hero's advance still unrolled; the advance stays on his card, so
  nothing is lost.
- The receiver of a trade request sees it only in the bell; the sender has a banner with a countdown.

## Gates

`GATE_PARALLEL=auto bash scripts/cloud/gate-backend.sh`: every step ok (3260 tests). A first run failed 17
rate-limit tests only because `RATE_LIMIT_ENABLED=0` had been added to the throwaway `backend/.env` for
the QA's repeated sign-ins; with it taken out, all green. `bash scripts/cloud/gate-frontend.sh`: every
step ok.

## Left to the phone run

Nothing phone-only was judged here.
