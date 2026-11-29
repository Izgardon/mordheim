"""Real kills (William, 29 Nov 2026: "just dead result"): a take-down is a kill once its victim's owner locks in a
serious injury result of Dead for him in his aftermath.

The Injuries step's rolls lock in as the draft carrying them is saved (lock_logs.py), and so does this: each save
compares the units the draft rolls Dead (the last roll, ticked, of effect `dead`: `injury_outcome`) with those it
rolled Dead before (`postbattle_json["aftermath"]["killed"]`, his unit keys, a henchman's per member), and marks
`BattleKill.killed` on one live take-down of each newly dead unit in this battle (the one that took him out, else the
latest), or takes it off each one no longer dead (an Undo, a re-roll). Nothing is queried when nothing changed. A
kill recorded after the victim was rolled Dead is a kill from the start (`killed_on_record`). It needs the victim's
warband in the app and its owner's aftermath: a typed-in or reported opponent gives none.
"""

from functools import reduce
from operator import or_

from django.db.models import Q

from ...models import BattleKill, BattleParticipant
from ...validation.unit_keys import parse_unit_key
from ..injuries import injury_outcome
from .steps import block

VICTIM_KINDS = ("hero", "henchman", "hireling")


def _dead(draft: dict) -> list[str]:
    results = draft.get("unit_results") or {}
    return sorted(
        key
        for key, result in results.items()
        if isinstance(result, dict) and key.split(":")[0] in VICTIM_KINDS and injury_outcome(result, key).dead
    )


def _victims(unit_keys: set[str]) -> Q:
    """The battle_kill rows whose victim is one of these units ("hero:12", "henchman:88")."""

    def victim(unit_key: str) -> Q:
        parsed = parse_unit_key(unit_key)
        kind = parsed["unit_type"]
        return Q(victim_kind=kind, **{f"victim_{kind}_id": parsed["unit_id"]})

    return reduce(or_, (victim(key) for key in sorted(unit_keys)))


def mark_dead_kills(participant: BattleParticipant, draft: dict) -> None:
    """Keep the take-downs of his units rolled Dead marked as kills, and the units on the draft's aftermath block (the
    caller saves the draft)."""
    now = _dead(draft)
    before = list(block(participant).get("killed") or [])
    draft.setdefault("aftermath", {})["killed"] = now
    gone, new = set(before) - set(now), set(now) - set(before)
    if not gone and not new:
        return
    rows = BattleKill.objects.filter(
        battle_id=participant.battle_id, victim_warband_id=participant.warband_id, voided_at__isnull=True
    )
    if gone:
        rows.filter(_victims(gone)).update(killed=False)
    if new:
        picked: dict[str, int] = {}
        for kill in rows.filter(_victims(new)).order_by("-took_out_victim", "-id"):
            picked.setdefault(str(kill.victim_unit_key), kill.id)
        BattleKill.objects.filter(id__in=picked.values()).update(killed=True)


def killed_on_record(victim_participant: BattleParticipant | None, battle_id: int, victim: dict | None) -> bool:
    """A take-down of a unit (`victim`, read for the kill) recorded now is a kill when its owner has already rolled him
    Dead and none of his other take-downs is one."""
    victim_key = str((victim or {}).get("unit_key"))
    if victim_participant is None or victim_key not in (block(victim_participant).get("killed") or []):
        return False
    others = BattleKill.objects.filter(battle_id=battle_id, voided_at__isnull=True, killed=True)
    return not others.filter(_victims({victim_key})).exists()
