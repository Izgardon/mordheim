"""The After the battle card's Still to do (William, 1 Dec 2026: "i like the injuries in a still to do with checkbox, it
should cover the d100 results as well").

A row for each unit whose serious injury, once the Injuries step is locked in, leaves the player something the app
doesn't do itself: the results it applies nothing of (injuries.py's `manual`, on the D66 table and the D100's), a
Mutation or Madness whose follow-up was never rolled, and the part a result leaves over beside the missed games it counts
(Arm Wound's and Smashed Leg's second roll, a Captured hero's ransom or exchange). Deep Wound's missed games are its
whole effect, so it needs none. Each row says what is left in the server's words, and its Done tick is kept with the
post battle, under the aftermath block (`postbattle_json["aftermath"]["to_do_done"]`, the unit keys ticked), so every
device and every member who reads the warband sees it. Only a unit's last roll counts, as at finalise.
"""

from typing import Any

from django.db import transaction

from apps.campaigns.chronicle import injured_results

from ...models import BattleParticipant
from .steps import block

DONE = "to_do_done"

# What each result leaves to the player, by its label as the tables name it (injuries.py).
LEFT: dict[str, str] = {
    "Multiple Injuries": (
        "Roll D6 more times on the serious injury chart, re-rolling Dead, Captured and Multiple Injuries."
    ),
    "Madness": "Roll a D6: on 1-3 he has Stupidity, on 4-6 Frenzy, from now on.",
    "Bitter Enmity": "Roll a D6 for whom he hates from now on, as the chart says.",
    "Sold to the Pits": (
        "Fight the Pit Fighter. If he wins, he gains 50 gc and +2 Experience; if he loses, a D66 of 11-35 kills him,"
        " else he comes back without his weapons and armour."
    ),
    "Arm Wound": (
        "Roll a D6: on a 1 his arm is amputated and he may use only a single one-handed weapon from now on, and"
        " misses no game."
    ),
    "Smashed Leg": "Roll a D6: on a 1 he may not run any more (he may still charge), and misses no game.",
    "Captured": "Settle his capture with his captor: a ransom, an exchange, or what the captor's warband does.",
    "Mutation": "Roll a D66 on the random mutation table and give him the mutation.",
}
FALLBACK = "Apply this result from the chart on his card."


def _left(roll: dict[str, Any]) -> str | None:
    """What the roll leaves to the player, or None when the app applies all of it."""
    found = roll.get("effect")
    effect: dict[str, Any] = found if isinstance(found, dict) else {}
    kind, label = effect.get("kind"), str(roll.get("result_label") or "")
    if kind in ("mutation", "madness"):  # the follow-up names the special he gains
        return None if (roll.get(kind) or {}).get("special") else LEFT[kind.capitalize()]
    if kind != "manual" or label == "Deep Wound":
        return None
    return LEFT.get(label, FALLBACK)


def _done(participant: BattleParticipant) -> set[str]:
    ticked = block(participant).get(DONE)
    return {key for key in ticked if isinstance(key, str)} if isinstance(ticked, list) else set()


def still_to_do(participant: BattleParticipant) -> list[dict[str, Any]]:
    """His rows, in his results' order: `key` (the unit key), `unit` (his name), `result`, `left` and `done`."""
    done = _done(participant)
    rows = []
    for key, result in injured_results(participant.postbattle_json).items():
        rolls = [roll for roll in result.get("serious_injury_rolls") or [] if isinstance(roll, dict)]
        left = _left(rolls[-1]) if rolls and rolls[-1].get("apply", True) is not False else None
        if left is None:
            continue
        name = str(result.get("unit_name") or result.get("group_name") or key)
        rows.append({"key": key, "unit": name, "result": rolls[-1].get("result_label") or "", "left": left})
        rows[-1]["done"] = key in done
    return rows


class NotOnTheList(ValueError):
    """A tick for a unit with nothing left to do."""


def tick(participant_id: int, key: str, done: bool) -> list[dict[str, Any]]:
    """Tick or untick his row `key` under the participant's lock, so a camp save meanwhile keeps it; his rows after.
    Ticking a ticked row again changes nothing."""
    with transaction.atomic():
        participant = BattleParticipant.objects.select_for_update().get(id=participant_id)
        if key not in {row["key"] for row in still_to_do(participant)}:
            raise NotOnTheList("Nothing is left to do for that unit.")
        ticked = _done(participant)
        now = ticked | {key} if done else ticked - {key}
        if now != ticked:
            stored = dict(participant.postbattle_json)
            stored["aftermath"] = {**block(participant), DONE: sorted(now)}
            participant.postbattle_json = stored
            participant.save(update_fields=["postbattle_json", "updated_at"])
        return still_to_do(participant)
