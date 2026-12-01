"""The book's serious injury table, from the snapshot's `serious-injuries.json` (its "serious injury" entries; the
file also holds the rules and psychology the pages link to): each result's D66 rolls, the book's name and its rule
text, cleaned as the warband templates' rules are (template_text.py), into `out/serious-injuries.json`. The server's
D66 table (apps/battles/services/injuries.py) follows it, and seed_spells_and_special gives the specials the injury
tables grant by name their text from it. The D100 table is William's (1 Dec 2026, `sources/serious-injuries-d100.json`),
read the same way into `out/serious-injuries-d100.json`."""

import re
from typing import Any

from catalogue_import.common import load_json
from catalogue_import.sources import SOURCES
from catalogue_import.template_text import clean_rule

D100_SOURCE = SOURCES / "serious-injuries-d100.json"

SERIOUS_INJURY = "serious injury"
_ROLL = re.compile(r"^(\d{2})(?:-(\d{2}))?\s+(\S.*)$")  # "62-63 Hardened", "64 Horrible Scars"


def build_serious_injuries(entries: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Each serious injury in the file's order: `low` and `high` (its D66 rolls), `name` and `text`. An injury whose
    name doesn't start with its roll stops the build."""
    rows = []
    for entry in entries:
        if entry.get("type") != SERIOUS_INJURY:
            continue
        match = _ROLL.match(str(entry.get("name") or "").strip())
        if match is None:
            raise ValueError(f"serious-injuries.json: no D66 roll in {entry.get('name')!r}")
        low, high, name = match.groups()
        texts = [clean_rule(rule.get("ruleFull")) for rule in entry.get("Rules") or [] if isinstance(rule, dict)]
        rows.append({"low": int(low), "high": int(high or low), "name": name, "text": "\n\n".join(filter(None, texts))})
    return rows


def build_d100_injuries(source: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    """William's D100 table (1 Dec 2026): each result's `low`, `high`, `name` and `text`, in order. A table that
    doesn't cover 1-100 once each stops the build."""
    table = source if source is not None else load_json(D100_SOURCE)
    rows = [{key: row[key] for key in ("low", "high", "name", "text")} for row in table["results"]]
    covered = [roll for row in rows for roll in range(row["low"], row["high"] + 1)]
    if covered != list(range(1, 101)):
        raise ValueError("serious-injuries-d100.json: the rolls aren't 1-100 once each in order")
    return rows
