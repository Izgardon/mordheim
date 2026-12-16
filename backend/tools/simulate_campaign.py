"""Play one whole campaign through the app's real HTTP API and report what broke and what grew.

Local only: run the backend with the query counter first,

    DJANGO_SETTINGS_MODULE=config.settings_sim uv run python manage.py runserver 127.0.0.1:8001 --noreload

then, from backend/,

    DJANGO_SETTINGS_MODULE=config.settings_sim uv run python -m tools.simulate_campaign --turns 15 --seed 7

Six players register, found and join a Mutiny in Marienburg campaign, raise six warbands from their lists and play
`--turns` battle turns (1v1s, three- and four-player games, a reported result now and then), each with its post battle
step by step, trades, bounties, encampments and districts between them, and the pages a player opens read after each
turn. The calls and their query counts land in `--out` (JSON) for tools/sim/report.py. Django is set up only for the
injury table's words and the final gold check; every write goes over HTTP.
"""

import argparse
import json
import os
import random
import sys
import time
from dataclasses import asdict

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings_sim")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="http://127.0.0.1:8001/api/")
    parser.add_argument("--turns", type=int, default=15)
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("--out", default="sim-calls.json")
    args = parser.parse_args()

    import django

    django.setup()
    from .sim.client import Recorder
    from .sim.season import play

    rec = Recorder(args.base)
    rng = random.Random(args.seed)
    run = f"s{args.seed}-{int(time.time()) % 100000}"
    started = time.time()
    world, crash = None, ""
    try:
        world = play(rec, rng, run, args.turns)
    except Exception:  # the run stops; what it measured is still written
        import traceback

        crash = traceback.format_exc()
        print(crash, file=sys.stderr)
    out = {
        "run": run,
        "seconds": round(time.time() - started, 1),
        "crash": crash,
        "notes": world.notes if world else [],
        "campaign_id": world.campaign_id if world else None,
        "calls": [asdict(call) for call in rec.calls],
    }
    with open(args.out, "w") as handle:
        json.dump(out, handle)
    print(f"{len(rec.calls)} calls in {out['seconds']} s -> {args.out}")
    return 1 if crash else 0


if __name__ == "__main__":
    sys.exit(main())
