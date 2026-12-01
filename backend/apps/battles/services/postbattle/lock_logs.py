"""The aftermath's log lines, written as each roll locks in (William, 29 Nov 2026: "Aftermath logs on death rolls, level
ups etc should be recorded as they are clicked"; on Undo, "keep and mark undone").

A serious injury roll (death included) and an advance lock in when the draft that carries them is saved, rolled or
typed: each new one writes its warband log line there and then, in the shape the step's Next wrote before (an injury's
`personnel:serious_injury`, an advance's `advance:<kind>`). An advance still waiting on its hero's D6 ("Pending")
locks in when the D6 comes. A group's lad's got talent writes none: its promotion is its one line (William, 1 Dec
2026; units/services/promote.py). Undo takes a roll out of the draft, and its line stays, marked undone (`undone_at`). The
same roll saved again changes nothing; a roll that gained detail in place (a Mutation's follow-up D66, the apply tick)
has its line's payload brought up to date. A Dead result makes the victim's take-down a kill there and then
(dead_kills.py). Next then logs neither again (services/postbattle/logs.py,
advances.py); the gold and stat effects stay at Next.

Which line belongs to which roll is the server's own record, `postbattle_json["aftermath"]["logged"]`:
`{"injury:<unit key>:<index>" | "advance:<owner>:<index>": {"id": <log id>, "sig": [...]}}`, a group's advances
under the group (its members share them). Nothing is queried when nothing changed.
"""

from typing import Any

from django.db.models.functions import Now

from apps.warbands.models import WarbandLog

from ...models import BattleParticipant
from ...validation.unit_keys import parse_unit_key
from ..injuries import injury_outcome
from .advances import LADS_GOT_TALENT, PENDING
from .dead_kills import mark_dead_kills
from .steps import block

ADVANCE_LOG_TYPES = {"hero": "hero", "henchman": "henchmen", "hireling": "hireling"}


def _injury_lines(unit_results: dict[str, dict]) -> dict[str, tuple[list, tuple[str, str, dict]]]:
    lines = {}
    for unit_key, result in unit_results.items():
        rolls = result.get("serious_injury_rolls") or []
        name = result.get("unit_name") or unit_key
        for index, roll in enumerate(rolls):
            sig = [roll.get("rolls") or [], roll.get("result_code")]
            log = injury_outcome({**result, "serious_injury_rolls": rolls[: index + 1]}, name).log or {}
            lines[f"injury:{unit_key}:{index}"] = (sig, ("personnel", "serious_injury", log))
    return lines


def _advance_payload(kind: str, name: str, advance: dict[str, Any]) -> dict[str, Any]:
    """The payload the card's level-up logs (advances._payload's shape)."""
    payload: dict[str, Any] = {
        "group" if kind == "henchman" else "hero": name,
        "advance": {"id": advance["id"], "label": advance.get("label") or advance["id"]},
    }
    rolls = advance.get("rolls") or []
    if len(rolls) >= 2:
        payload["roll1"] = {"dice": "2D6", "result": {"total": rolls[0] + rolls[1]}}
    if len(rolls) == 3:
        payload["roll2"] = {"dice": "D6", "result": {"total": rolls[2]}}
    return payload


def _advance_lines(unit_results: dict[str, dict]) -> dict[str, tuple[list, tuple[str, str, dict]]]:
    lines = {}
    for unit_key, result in unit_results.items():
        kind = parse_unit_key(unit_key)["unit_type"]
        group = kind == "henchman"
        owner = f"group:{result.get('group_name') or unit_key}" if group else unit_key
        name = (result.get("group_name") if group else result.get("unit_name")) or unit_key
        for index, advance in enumerate(result.get("advances") or []):
            key = f"advance:{owner}:{index}"
            if advance["id"] in (PENDING, LADS_GOT_TALENT) or key in lines:  # waiting on its D6, the promotion's own
                continue  # line, or a group's, logged once
            sig = [advance["id"], advance.get("rolls") or [], advance.get("at")]
            payload = _advance_payload(kind, name, advance)
            lines[key] = (sig, ("advance", ADVANCE_LOG_TYPES.get(kind, "hero"), payload))
    return lines


def log_locked_rolls(participant: BattleParticipant, draft: dict) -> None:
    """Write the lines of the rolls this draft locks in, mark undone those it no longer holds, and keep which line is
    which on the draft's aftermath block (the caller saves the draft)."""
    results = draft.get("unit_results") or {}
    now = {**_injury_lines(results), **_advance_lines(results)}
    logged: dict[str, dict] = dict(block(participant).get("logged") or {})
    undone = [entry["id"] for key, entry in logged.items() if key not in now or entry["sig"] != now[key][0]]
    for key in [key for key, entry in logged.items() if key not in now or entry["sig"] != now[key][0]]:
        del logged[key]
    if undone:
        WarbandLog.objects.filter(id__in=undone, undone_at__isnull=True).update(undone_at=Now())
    fresh = [key for key in now if key not in logged]
    rows = WarbandLog.objects.bulk_create(
        WarbandLog(warband_id=participant.warband_id, feature=feature, entry_type=entry_type, payload=payload)
        for key in fresh
        for feature, entry_type, payload in [now[key][1]]
    )
    for key, row in zip(fresh, rows, strict=True):
        logged[key] = {"id": row.id, "sig": now[key][0], "payload": now[key][1][2]}
    _refresh_in_place(logged, now)
    draft.setdefault("aftermath", {})["logged"] = logged
    mark_dead_kills(participant, draft)  # a Dead roll makes its take-down a kill as it locks in (William, 29 Nov 2026)


def _refresh_in_place(logged: dict[str, dict], now: dict[str, tuple[list, tuple[str, str, dict]]]) -> None:
    """A roll that gained detail without changing (a Mutation's follow-up, the apply tick): its line follows."""
    changed = [key for key, entry in logged.items() if entry.get("payload") != now[key][1][2]]
    rows = [WarbandLog(id=logged[key]["id"], payload=now[key][1][2]) for key in changed]
    if rows:
        WarbandLog.objects.bulk_update(rows, ["payload"])
    for key in changed:
        logged[key]["payload"] = now[key][1][2]
