# Mordheim Chronicler

A campaign and warband manager for **Mordheim**, the tabletop skirmish game. It keeps every warband, battle and house rule of a campaign in one place, on the web and on your phone at the table.

**Live at [thechronicler.co.uk](https://thechronicler.co.uk)** · [What it does](https://thechronicler.co.uk/about)

## What it does

- **Warbands.** Heroes, henchmen and hired swords with their profiles, kit, skills, spells and experience. Gold, rating and resources move with every purchase, sale and battle, and a **Needs attention** card lists anything that looks off.
- **A store that knows your warband.** Your warband's own equipment lists come first, at their prices, with rarity, rare-item search rolls and who can buy what.
- **Battle mode.** A card for every model on the table: wounds, knocked down or stunned, kills and a live feed that everyone in the battle follows on their own phone. It prompts the rout test and any random happenings the campaign uses.
- **Post battle.** Serious injuries, experience and advances, then exploration. Rolls are made in the app or typed in from the table, and upkeep and missed games are counted for you.
- **The campaign.** Standings, battles, a chronicle, house rules, campaign rules and charts, a weighted scenario list with a random draw, and suggestions for who plays whom.
- **Campaign types.** Campaign points with plots, or a campaign map whose districts warbands take and hold, or neither. Encampments, trade locations and blood pacts are switched on per campaign.
- **Every setting.** Mordheim and its grades, Mutiny in Marienburg, Lustria, Khemri, Border Town Burning, Empire in Flames, The Nemesis Crown, Sartosa, Mousillon, Karak Azgal, Athel Loren and more. A campaign ticks the settings it plays, and a published campaign brings its rules and charts with it.
- **The workshop.** Your own warbands, warband lists, items, skills and the rest, built outside any campaign and shared by code or link (`/w/<code>`, `/l/<code>`).
- **At the table.** Installable on Android and iPhone, readable offline, with 3D dice in your warband's colour, accolades for your units, push notifications and a printable roster.

The catalogue holds over 140 warband lists, 21 settings, 190 scenarios, 570 items, 600 skills, 530 spells and prayers and 210 hired swords and dramatis personae.

It is a guide, not a gatekeeper: over the hero cap, off your list or short on gold, it warns and lets you carry on, because house rules happen.

## Stack

| Part | What |
| --- | --- |
| Backend | Django and Django REST Framework, Python 3.12, managed with [uv](https://docs.astral.sh/uv/) (`backend/`) |
| Frontend | React, Vite and TypeScript, TanStack Query, Tailwind (`frontend/`) |
| Database | PostgreSQL 16 |
| Realtime | Pusher (soketi locally) |
| Email | Resend (password resets) |
| Sign-in | Email and password, Google and Discord |
| Hosting | Render (API), Neon (Postgres), Vercel (frontend), Cloudflare (DNS) |

## Run it locally

You need Docker.

```bash
docker compose up --build --watch
```

| Service | Address |
| --- | --- |
| The app | http://localhost:5173 |
| The API | http://localhost:8000/api/health/ |
| Realtime (soketi) | localhost:6001 |
| Database browser (pgweb) | http://localhost:8081 |

Then load the catalogue and a played demo campaign:

```bash
docker compose exec backend python manage.py migrate
```

```bash
docker compose exec backend python manage.py seed_all
```

```bash
docker compose exec backend python manage.py seed_demo_campaign
```

Sign in as `captain@mordheim.test` with the password `password`. Stop everything with `docker compose down`.

`seed_all` loads the whole catalogue from `backend/catalogue_import/out/`: settings and grades, warband types and lists, items, skills, spells, specials, the bestiary, hired swords, dramatis personae, scenarios, charts and the published campaigns. Rebuild that data from its sources with `python -I catalogue_import/build.py` in `backend/`.

Compose points the frontend and backend at the local soketi. Never run them outside compose with `.env` files that hold real Pusher keys.

## Checks

CI runs all of these, and every commit must pass them: `.github/workflows/backend.yml` when `backend/` changes (its tests in parallel, with coverage weekly and on demand) and `frontend.yml` when `frontend/` changes. A push that touches neither, such as docs, runs nothing.

Backend, in `backend/`:

```bash
uv run python manage.py test
```

```bash
uv run ruff check . && uv run ruff format --check .
```

```bash
DJANGO_SETTINGS_MODULE=config.settings uv run mypy . --config-file pyproject.toml
```

Frontend, in `frontend/`:

```bash
npm run test:run && npm run typecheck && npm run lint && npm run format:check
```

The end-to-end suite lives in `e2e/` (Playwright). In a Claude Code cloud session, `scripts/cloud/` holds the setup, the gates (`gate-backend.sh`, `gate-frontend.sh`), the e2e runner and the dev servers.

## Layout

```
backend/
  apps/              one Django app per area: campaigns, warbands, battles, items, skills,
                     spells, special, hirelings, bestiary, scenarios, workshop, accolades, ...
  catalogue_import/  the catalogue's sources and the build that turns them into seed data
  config/            settings, URLs, the test runner
frontend/
  src/features/      one folder per area, matching the backend's apps
  src/components/ui/ the shared components of the Forge theme
  api/               the Vercel function that gives shared pages their link previews
e2e/                 Playwright tests
docs/                engineering rules, plans, audits and working notes
scripts/cloud/       cloud session setup, gates and dev servers
```

## Read before changing code

- [`docs/ENGINEERING_RULES.md`](docs/ENGINEERING_RULES.md): the rules and the definition of done (the server owns business rules, query budgets, thin views, atomic gold changes, size limits, a failing test with every bug fix).
- [`CLAUDE.md`](CLAUDE.md): how every part of the app works today and why, with the product owner's decisions.
- [`docs/working-notes.md`](docs/working-notes.md): production, deploys and the standing decisions.

## Credits

Sigils and icons from [game-icons.net](https://game-icons.net), licensed CC BY 3.0. The campaign map's default layout and rules follow Philip Spence's "A mighty map of horror and adventure", after Chrismish's 2010 campaign. The catalogue draws on the Mordheim community's archives of the rules and supplements.

Mordheim is a trademark of Games Workshop. This is an unofficial fan project, not affiliated with or endorsed by Games Workshop.
