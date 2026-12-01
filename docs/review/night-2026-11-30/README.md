# Night of 30 Nov 2026: what's on this branch

The branch `claude/magical-hawking-juwz07` holds the night's work on top of `main` (4b1b4f80). Nothing is on `main` or in production yet. Both gates pass on the combined branch: the frontend's 2,132 tests, typecheck, lint, format and build, and the backend's tests, ruff, mypy, migrations and deploy checks.

## Built

- **Campaign map** (`features/map/`, `apps/campaigns` map models, migrations `campaigns/0031`–`0032`): the campaign setting `enable_map`, with the default Mordheim layout of 32 districts and 63 roads taken from William's screenshot, holders, rules lines, connected districts and an edit mode. The art is our own; uploaded pictures are stored in the database. The CLAUDE.md bullet describes it.
- **3D dice** (`lib/dice-3d/`, pollyroll 0.6.2): dice land on the rolled, typed or received values, other players' rolls arrive over realtime, there's a CSS fallback and a switch in Account → Appearance. See `docs/plans/dice.md`, "What was built".
- **Phone fixes:** 13 small fixes from the phone run-through (`phone-run-through.md`).
- **Web fixes:** 4 bug fixes from the desktop run-through (`web-run-through.md`), each with a test that fails before the fix.

## Reports

| File | What |
| --- | --- |
| `data-check.md` | Warbands, skills, spells and items sense-check. Report only: no data changed. |
| `web-run-through.md` | Desktop flows, bugs fixed, questions |
| `phone-run-through.md` | Phone flows on iPhone 13, iPhone SE and Pixel 7, fixes, questions |
| `feature-ideas.md` | Ten ranked feature ideas from the game's rules |

## Questions waiting for William

**Map**
- **Guessed roads:** Sigmar Haven to River Gate, Brigandsburg to East Gate, West Gate to Noble District, and The Pit to Poor Quarter. "Noble District" is a placeholder name.
- **Rules text:** only Middle Bridge has rules text.
- **Presets:** should any preset switch the map on?

**Dice**
- **Dice colour:** add a dice colour picker in warband Settings? Every warband today holds the same default green.
- **D10:** a 10 shows as 0, as on a real die.

**Run-throughs**
- **Read and roll** opens on the top bar's last dice, so 2D6 where a place says "Roll a D6". Should it start on the place's dice?
- **Injuries left to the player:** Robbed, Bitter Enmity, Sold to the Pits and Survives Against the Odds are left for the player to apply, and the Injuries step doesn't say so.
- **Half Price Armour** halves the base price but not a dice part.
- **Lad's Got Talent** writes three log lines, one of them "Recruited ...".
- **Phone confirms:** full-width buttons? The battle's Jump button covers Kill while scrolling.
- **Dates:** one date format everywhere?

**Data:** the data report's top ten.
