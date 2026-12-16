"""The simulation's report: `python -m tools.sim.report sim-calls.json` prints markdown.

Per endpoint (method and path with ids blanked): calls, refusals, median and max query count and server time, and the
query count and time early in the campaign (turns 0-2) against late (the last three turns). An endpoint is flagged as
growing when its late median query count is above its early one, or its late median time is at least 1.5x its early
one and 20 ms more. Production's time is estimated as queries x 1.5 ms (Render to Neon, a round trip each) plus the
server's own time less the local query time.
"""

import json
import statistics
import sys
from collections import defaultdict

ROUND_TRIP_MS = 1.5


def _median(values: list[float]) -> float:
    return statistics.median(values) if values else 0.0


def build(path: str) -> str:
    data = json.load(open(path))
    calls = data["calls"]
    last = max((call["turn"] for call in calls), default=0)
    groups: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for call in calls:
        groups[(call["method"], call["endpoint"])].append(call)
    lines = [f"# Simulation {data['run']}", "", f"{len(calls)} calls in {data['seconds']} s over {last} turns."]
    if data.get("crash"):
        lines += ["", "## Crash", "", "```", data["crash"][-3000:], "```"]
    refusals = [call for call in calls if call["status"] >= 300]
    lines += ["", f"## Refusals ({len(refusals)})", ""]
    seen: dict[tuple, int] = defaultdict(int)
    for call in refusals:
        seen[(call["method"], call["endpoint"], call["status"], call["detail"][:200], call["expected"])] += 1
    for (method, endpoint, status, detail, expected), count in sorted(seen.items(), key=lambda item: -item[1]):
        mark = " (asked for)" if expected else ""
        lines.append(f"- {count}x {method} {endpoint} {status}{mark}: {detail}")
    lines += ["", "## Endpoints", ""]
    lines.append(
        "| endpoint | calls | queries med/max | early→late q | server ms med/max | early→late ms | prod est ms (late) | flag |"
    )
    lines.append("|---|---|---|---|---|---|---|---|")
    rows = []
    for (method, endpoint), group in groups.items():
        ok = [call for call in group if call["status"] < 300]
        if not ok:
            continue
        queries = [call["queries"] for call in ok]
        times = [call["server_ms"] for call in ok]
        early = [call for call in ok if call["turn"] <= 2]
        late = [call for call in ok if call["turn"] >= max(last - 2, 3)]
        eq, lq = _median([c["queries"] for c in early]), _median([c["queries"] for c in late])
        et, lt = _median([c["server_ms"] for c in early]), _median([c["server_ms"] for c in late])
        base_q = lq if late else _median(queries)
        base_t = lt if late else _median(times)
        prod = base_t + base_q * ROUND_TRIP_MS  # the local time already holds each query's own work
        flags = []
        if early and late and lq > eq:
            flags.append(f"queries +{lq - eq:g}")
        if early and late and lt >= 1.5 * et and lt - et >= 20:
            flags.append(f"time x{lt / max(et, 0.1):.1f}")
        if prod >= 250:
            flags.append("slow")
        rows.append(
            (
                bool(flags),
                prod,
                f"| {method} {endpoint} | {len(group)} | {_median(queries):g}/{max(queries)} | "
                f"{eq:g}→{lq:g} | {_median(times):.0f}/{max(times):.0f} | {et:.0f}→{lt:.0f} | {prod:.0f} | {', '.join(flags)} |",
            )
        )
    rows.sort(key=lambda row: (not row[0], -row[1]))
    lines += [row[2] for row in rows]
    notes = data.get("notes") or []
    if notes:
        lines += ["", f"## Script notes ({len(notes)})", ""] + [f"- {note}" for note in notes]
    return "\n".join(lines)


if __name__ == "__main__":
    print(build(sys.argv[1]))
