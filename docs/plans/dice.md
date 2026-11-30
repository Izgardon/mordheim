# Dice on the screen: options (research, 29 Nov 2026)

William wants "an actual dice roller, as in dice appearing on the screen", and asked to "hold off for now, maybe explore other package options". This note compares the options. William then chose 3D physics dice, and the recommendation below was built on 30 Nov 2026 (next section); the research follows it unchanged.

## What was built (30 Nov 2026)

pollyroll, pinned at 0.6.2, behind our wrapper `frontend/src/lib/dice-3d/`, with our CSS dice as the fallback, as recommended. Nothing here changes a roll: the values come first and the dice land on them.

- **Who throws.** `showRoll({ dice, values, who?, reason?, colour? })` (`index.ts`) is the only entry. The dice roller calls it for every roll it logs, rolled or typed (`useDiceRoller`; also the aftermath's `PlaceRollPanel`), and `DiceEntry`'s Roll, `RollControl`'s Roll and the explore step's `ExploreDie` for theirs (a typed face elsewhere throws nothing: the table rolled it). `DiceEntry`'s `throwDice={false}` is the roller's own boxes, so a roll is thrown once.
- **Lazy.** `index.ts` and `settings.ts` are a few hundred bytes in the app. The overlay (`stage.ts`, `css-dice.ts`, `dice-3d.css`) loads on the first roll, about 4.6 KiB gzip, and pollyroll's renderer only where the browser has WebGL2, 28.0 KiB gzip (67.6 KiB raw). The entry chunk grew 0.04 KiB (108.22 to 108.26 of 110). The service worker precaches the three new chunks with the rest (`**/*.{js,css}`, 79 KiB raw more), so the first roll works offline. No CSP change: pollyroll uses no worker, WebAssembly, eval, fetch or blob URL.
- **One tray** (`tray.ts`): made on the first roll into the session's one overlay and reused by every roll and every dialog; `maxDpr: 2`; pollyroll stops drawing once the dice settle; the page hidden for 30 s disposes it (made again on the next roll). `webglcontextlost` disposes it for good, and the rolls read as numbers from then on. A tray that reports `supported: false` is disposed at once and the CSS dice take over.
- **The overlay** (`stage.ts`): fixed, `pointer-events: none`, z-index 80 (above every dialog), the dice under `aria-hidden`. It throws (about 1 to 1.5 s; a D66 about 2 s, below), then reads the result out large on a panel (the total, the dice and values when there are several or a modifier, then whose and what for), holds 1.4 s and fades in 0.3 s. A newer roll takes it over. The dice land in the page the reader can see: left of an open drawer (the web's dice panel), above a bottom sheet, else the whole screen (`placement.ts`). Its colours are the theme tokens.
- **Our dice on pollyroll's** (`plan.ts`): D6, 2D6, 3D6 as d6; **D66 as two d6, the tens thrown first and the units after it lands** (pollyroll's second wave), so the two can be told apart on the tray, and the readout says 35; **D3 as pollyroll's Fudge cube relabelled 1, 1, 2, 2, 3, 3**, a real D3; **D100 as pollyroll's tens-and-units pair**; D8, D10 (its own 0 for 10, with 6 and 9 underlined), D12 and D20 as themselves.
- **The fallback** (`css-dice.ts`, no WebGL2): CSS cubes tumbling to the face (a D66's tens cube first, a D3's cube marked 1-1-2-2-3-3) and a flipping token for D8 to D100.
- **Reduced motion**: pollyroll's `reducedMotion: 'auto'` shows the dice settled with a short fade in; the CSS dice land still.
- **Colour** (`look.ts`): the warband's `dice_color`, labels dark or light by contrast. Every warband has one, the model's default `#2e8555`, and no screen sets it, so that default reads as no choice and the dice take the theme's accent.
- **Others' rolls**: the backend sends `dice.rolled {warband_id, warband, player, dice, rolls, total, reason, dice_color}` on the campaign's events channel after a `dice_roll` log line commits, skipping the roller's socket (`apps/warbands/services/dice_rolls.py`); a payload that doesn't read as a roll, or a workshop warband's, sends nothing. `useDiceTable` (in `RealtimeProvider`) throws it named for its player in his warband's colour, or shows a toast with the numbers when the reader has dice off or a field focused, and nothing while the page is hidden. It also sets the reader's own dice colour. Not tested live here: a cloud session has no soketi.
- **Appearance**: Account → Appearance's **3D dice** switch, per device (`settings.ts`, localStorage in try/catch, on by default).
- **Tests**: vitest for the mapping, renderer choice, tray (pollyroll mocked), overlay, toggle, placement and colours; the rest of the app's tests mock `@/lib/dice-3d` (`test/setup.ts`) and assert `showRoll`. Backend: `test_dice_rolled.py`.
- **Checked** in headless Chromium (WebGL2 on SwiftShader) on the web, iPhone 13 and Pixel 7 emulation, light and dark, with WebGL turned off (the CSS dice), and with reduced motion. Not measured: a real phone GPU's frame rate and heat, the trial step 1 below still asks for.

## Summary and recommendation

**Recommendation: try `pollyroll` first, in a one-day trial on William's phones, behind a small wrapper of our own. Keep our own CSS dice as the fallback.**

- **What pollyroll gets right.** It is about 28 KiB gzip with no image or sound files to host. It needs no physics worker, no WebAssembly and no change to our CSP. It shows any result we give it ("result-first"), so a typed roll and another player's roll can be shown exactly. It has d6, d8, d10, d12, d20 and d100 (shown as two d10s), colour skins, `prefers-reduced-motion` built in, and a `dispose()` that frees the GPU. It stops drawing once the dice settle.
- **The catch: it is brand new.** The first release was 6 Oct 2026. It has one main author and about 46 downloads a week, and its README says mobile GPUs have not been measured. It is MIT and small, so if it is abandoned we can pin it or copy it into the repo. The wrapper keeps the rest of the app from depending on it.
- **If the trial fails** (poor frame rate on a mid-range Android, iPhone trouble): the next choice is `open-dice-dnd` (three.js + cannon-es, actively developed, sets results in advance), at about ten times the download. Its Blob workers would need `worker-src blob:` in the CSP.
- **Not recommended:**
  - **`@3d-dice/dice-box`**, the library we used before. No release since Aug 2024, and about 600 KiB gzip for the first roll. It can't land on a given result. It would need `'wasm-unsafe-eval'` and a `data:` worker added to our now-enforced CSP. It is also the engine that leaked WebGL contexts.
  - **Lottie dice**: a pre-drawn animation is needed per face, so d10 and d100 are impractical, and the modern player is about 490 KiB of WebAssembly.
- **Our own CSS 3D d6 (about 5 KiB, no WebGL)** is worth building in any case as the fallback. It tumbles a cube to the face we choose, covers D6, 2D6, 3D6, D66 and D3 (a d6 marked 1, 1, 2, 2, 3, 3, as real D3s are), and shows D10 and D100 as a flipping number token. On its own it is a respectable answer if William is happy with d6 cubes plus flat tokens for the rest.

## Comparison

Sizes are gzip, measured by minifying each package (or its published build) here; "first roll" is everything downloaded before dice appear. Downloads are npm's weekly figure on 29 Nov 2026. "Last change" is the latest commit on GitHub.

| Option | Version, last release (last change) | Licence | Weekly downloads | First roll (gzip) | Needs | Lands on a given result | Our dice | Colour | React |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **pollyroll** | 0.6.2, 8 Nov 2026 (9 Nov 2026) | MIT | 46 | **~28 KiB, no assets** | WebGL2; own small physics, main thread | **Yes, by design** (values chosen first; JSON event can be replayed) | d6, d8, d10, d12, d20, d100 (two d10s); D66 as 2 d6; D3 via custom labels | Skins: any colour, material, label colour | Hook + `<DiceTray>` (React ≥ 18) |
| open-dice-dnd | 1.13.0, 7 Nov 2026 (7 Nov 2026) | MIT | 594 | ~121 KiB + three ~133 + cannon ~24 ≈ **280 KiB** | WebGL, cannon-es, Blob Web Worker | Yes ("authoritative pre-determined results") | d4–d20, d100 | Per die: body, text, background | None (plain JS); peer three ^0.130 (old) |
| @3d-dice/dice-box-threejs | 0.0.12, 26 Oct 2022 (same) | MIT | 8,138 | ~144 KiB (bundles three r143 + cannon) + optional textures/sounds (2.3 MB folder) | WebGL, cannon-es | Yes (`"2d6@3,5"`) | d4–d20, d100 | Colour sets, custom colour | None |
| @drdreo/dice-box-threejs (fork) | 1.1.0, 4 May 2025 | MIT | 388 | ~173 KiB + textures | Same, newer three | Yes | Same | Same | None |
| @3d-dice/dice-box | 1.1.4, 24 Aug 2024 (21 Oct 2024) | MIT | 4,477 | **~600 KiB** (Babylon world ~410, Ammo wasm ~128, loader ~40, theme) | WebGL (Babylon 5), Ammo.js WebAssembly in a `data:` worker | **No** | d4–d20, d100 | Theme colour | None |
| @planarally/dice | 0.9.1, 19 Nov 2026 | none on npm | 564 | Babylon 9 + Havok wasm (several hundred KiB+) | WebGL, WebAssembly physics | Not documented | d4–d20 | Yes | None |
| react-3d-dice | 0.1.0, 12 Feb 2026 (only release) | MIT | 167 | ~6 KiB + three ~133 KiB | WebGL; no physics (settle animation) | Yes (`results` prop) | d4–d20 (d100 as two d10s by hand) | `color` | Component |
| threejs-dice | 1.1.0, 17 Feb 2019 | MIT | 108 | old three r90 + cannon | WebGL, cannon | Yes | d4–d20 | Yes | None; abandoned |
| react-dice-complete | 2.3.2, 23 Jun 2026 (17 Nov 2026) | ISC | 691 | **~8 KiB** | CSS 3D only | Yes (`rollAll([values])`) | **d6 face only** | Face and pip colour | Component (React 16–18) |
| react-dice-roll | 1.2.2, 19 Jul 2021 | MIT | 225 | ~8 KiB | CSS 3D | One die (`cheatValue`) | d6 only | Face colour | Peer React 16 only |
| roll-a-die / dice-roller-3d | 2.0.1, Apr 2021 / 1.0.4, Sep 2019 | MIT | 140 / 18 | ~25 KiB | CSS 3D | Yes (`values`) | d6 only | No | None |
| Lottie (lottie-react / dotlottie) | 3.1.2 / 0.22.3, 2026 | MIT | 4.4 M / 1.8 M | 46 KiB player (lottie-web light) or ~490 KiB wasm (dotlottie), plus one animation per face | Canvas/SVG, or WebAssembly | Only by picking a pre-drawn clip | Whatever is drawn; d10/d100 impractical | Only if the animation allows | Component |
| **Our own CSS d6 + 2D token** | — | ours | — | **~5 KiB** | Nothing | Yes | d6, 2D6, 3D6, D66, D3 as cubes; D8–D100 as a flipping token | Warband `dice_color` | Ours |
| @dice-roller/rpg-dice-roller | 5.5.4, 21 Nov 2026 | MIT | 7,020 | — (pulls mathjs) | — | — | Logic only, no visuals | — | — |
| dddice-js | 0.21.8, 2 Jun 2026 | — | 2,948 | — | A hosted service and account | Yes | Many | Yes | — |

`@dice-roller/rpg-dice-roller` and dddice are out of scope. The first is rolling logic, which we already have in `lib/dice.ts` and the server. The second is an online service, so it needs a signal and sends our rolls to a third party.

## Notes per option

- **pollyroll.** A roll is a plain JSON event whose `dice[].value` we fill ourselves: the faces we rolled, typed or received. The tray animates a throw from its seed and turns each die at the end so the given face is up. Sending the same event shows the same dice on another phone. Its limits, all from its README:
  - It needs WebGL2. That means iOS 15 or later; without it the tray draws nothing, and we fall back.
  - It draws a straight-down view with soft blob shadows. It reads more as "dice on a tray" than a cinematic throw.
  - It runs the physics on the main thread before the first frame: about 5 ms for 10 dice on a desktop, "several times that on slow phones".
  - It animates at most 30 dice.
  - One tray shares one set of labels, so a D3 on marked faces needs care. The simple way is a d6 plus the caption "halved".
- **open-dice-dnd.** Capable and active, with pre-set results and per-die colours. But it is about 280 KiB, depends on an old three.js line, and starts a Blob-URL worker that our CSP (`worker-src 'self'`) blocks. It says it falls back to the main thread; that needs checking.
- **dice-box and its three.js sibling.** dice-box-threejs exists because dice-box cannot land on a chosen result (its README says it was forked for that). Neither has had a release in two years or more. dice-box is also the heaviest option, and its assets (`.wasm`, theme `.json`) are not matched by our service worker's precache patterns, so its first roll would fail offline unless we added them.
- **CSS cubes (react-dice-complete and friends).** Light and simple, but d6 only. react-dice-complete's `sides` option still draws a cube. Our own is about the same work as adapting one, matches our theme, and avoids an extra dependency.

## Risks

- **Battery.** WebGL draws every frame while dice move. The roller must stop drawing once they settle (pollyroll does; others must be checked) and must never run an idle loop. We should cap the pixel ratio at 2 and keep the animation to about 1.5 s.
- **iOS memory.** This is the old bug: each WebGL context costs GPU memory, and iOS Safari reloads the tab under pressure, losing unsaved work. The rule is **one tray for the whole session**, created on the first roll, shared by every dialog, never one per mount. We should dispose it when the page is hidden for a while, and listen for `webglcontextlost` (pollyroll handles it) so a lost context falls back to numbers instead of breaking the roller.
- **Offline cache size.** Every lazy chunk matching `**/*.js` is precached by the service worker. Each deploy therefore downloads the dice chunk to every installed phone, rolled or not.
  - pollyroll adds about 28 KiB, which is negligible.
  - A three.js option adds about 160 to 280 KiB.
  - dice-box adds about 600 KiB, plus file types we would need to add to `globPatterns`.
  - Workbox skips files over 2 MiB.
- **Accessibility.** The dice are decoration. The numbers stay the result: the existing `DiceEntry` boxes, the total and the log line appear at once and never wait for the animation. The canvas is `aria-hidden` (or pollyroll's `role="img"` with the result as its label), and nothing is announced twice.
- **Reduced motion.** With `prefers-reduced-motion: reduce` there is no throw, the dice simply appear settled (pollyroll's `reducedMotion: 'auto'` does exactly that), or the 3D tray is skipped.
- **The library going quiet.** pollyroll is about a month old with one author. We would pin the exact version, wrap it in our own module, and keep the CSS fallback working, so removing it costs one file.
- **Typing still wins.** Dice on screen must never slow typing in a roll ("every roll can be typed in"). Typed faces animate too, quickly, and the boxes stay editable throughout.

## How it would fit

- **Lazy, never in the entry bundle.** A wrapper `lib/dice-3d/` exposes `showRoll({ dice: "2D6", faces: [3, 5], colour })` and loads the library with `import()` on the first roll. The entry budget (`npm run size`, about 108 of 110 KiB) is untouched, and the size check stays green because a dynamic import is not preloaded.
- **One overlay, many callers.** A single fixed, pointer-transparent overlay holds the one tray, portalled above dialogs and bottom sheets. The quick roller (`DiceRoller`), the pre-battle roll lines, the aftermath's `PlaceRollPanel` and `DiceEntry` call `showRoll`; none mounts its own canvas.
- **Our dice mapped onto it:**
  - **D6, 2D6, 3D6:** that many d6.
  - **D66:** two d6, read tens then units, as the caption already says.
  - **D3:** a d6 showing a face that halves to the result (1–2 → 1, 3–4 → 2, 5–6 → 3), or a d6 marked 1, 1, 2, 2, 3, 3.
  - **D100:** pollyroll's tens and units pair.
  - **D8, D10, D12, D20:** their own shapes.
- **Colour.** The die colour is the warband's `dice_color` (already stored and in the warband payload). Other players' dice show in their warband's colour, so you can see whose roll it is.
- **Appearance toggle.** Account → Appearance gets "Dice on screen: On / Off". It is a per-device convenience, stored in `localStorage` in a try/catch. It defaults to On, but Off when the OS asks for reduced motion. With it Off, nothing is downloaded.
- **Others' rolls.** Today another player sees your roll only as a log line, after a refetch. To throw their dice on your screen, the roll needs a small realtime event carrying its faces, e.g. `dice.rolled {warband_id, dice, rolls, total, reason}`. It would go on the campaign events channel (or the battle's while one is open), after commit, skipping the roller's socket, as `warband.changed` does. It must carry the change, not a "refetch" ping, per the engineering rules. A receiver plays it only when their toggle is On, on a battle or aftermath page, and never over a dialog they are typing in. Otherwise they see a toast with the numbers.
- **No WebGL2 or a lost context:** the CSS d6 and token fallback, or just the numbers.

## Rough size of the work

| Step | Work | Size |
| --- | --- | --- |
| 1. Trial | pollyroll on a mid-range Android and William's iPhone: frame rate, heat, look, D66 and D100 readability; decide | 1 day |
| 2. Wrapper and overlay | `lib/dice-3d/` (lazy load, one tray, dispose on hide, context-loss fallback), mapping our dice, colour from `dice_color`, wired into the quick roller, `DiceEntry` and the place panel; vitest with the library mocked (jsdom has no WebGL) | 2–3 days |
| 3. Appearance toggle and reduced motion | Setting, defaults, tests | 0.5 day |
| 4. Others' rolls | Backend event after commit with tests (Pusher mocked), frontend listener, rules for when to play | 1–2 days |
| 5. CSS fallback | Our own d6 cube and number token, used when WebGL2 is missing (or as the whole feature if the trial fails and William prefers it to a 280 KiB library) | 1–2 days |

**In all, about 1 to 1.5 weeks**, done as separate PRs (the backend event apart from the frontend). If step 1 rules pollyroll out, steps 2 to 4 hold for open-dice-dnd too, plus about half a day for its CSP change and the three.js chunk.

## Sources

- npm registry (`npm view`, `npm pack`, registry search for weekly downloads) and GitHub commit history, 29 Nov 2026.
- pollyroll README (in its npm package); [dice-box-threejs](https://github.com/3d-dice/dice-box-threejs) (predetermined rolls); [dice-box](https://github.com/3d-dice/dice-box) and [its docs](https://fantasticdice.games/docs/usage/config); the open-dice-dnd, react-3d-dice, react-dice-complete, react-dice-roll and roll-a-die READMEs.
- Our history: `docs/review/features/07-frontend-platform.md` (Dice) and `docs/review/PERFORMANCE.md` (PERF-39); CSP in `frontend/vercel.json`; precache patterns in `frontend/src/lib/pwa/pwa-options.ts`.
