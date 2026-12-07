"""Neutral groups: creatures nobody plays, added to a fight by anyone in it (next step 6).

They live on the battle (`Battle.neutral_groups_json`), go out in every snapshot, and are never rostered: nothing of
them reaches the post-game. A group is only a name (William, 25 Nov 2026: "a named group where I can add whatever unit
to it in whatever amounts"): `{key, name, creatures}`, made empty and filled through Add a unit. Each creature carries
its own type and profile, so one group may hold several kinds: `{key, name, creature_type, stats, max_wounds, status,
wounds}`, its key stable (`<group key>-<n>`) so a kill can name it as its victim. Status is "standing", "knocked_down",
"stunned" or "out_of_action"; each new round stands the creatures up a step, as it does the players' units
(services/rounds.py). A group stored before (one type and profile on the group) is read through
`neutral_groups.public_groups`.
"""

from typing import Any

from ..models import Battle, BattleEvent
from .errors import Refused
from .events import append_event
from .neutral_groups import creature_type, creatures_of, neutral_groups
from .unit_information import ALL_OVERRIDE_STAT_KEYS, ARMOUR_SAVE_STAT_KEY, KNOCKED_DOWN, STUNNED

STANDING, OUT_OF_ACTION = "standing", "out_of_action"
CREATURE_STATUSES = (STANDING, KNOCKED_DOWN, STUNNED, OUT_OF_ACTION)
MAX_GROUPS = 12
MAX_CREATURES = 30
NOT_FOUND = "No such group or creature in this battle."


def _text(data: Any, field: str, limit: int) -> str:
    value = data.get(field) if isinstance(data, dict) else None
    text = value.strip() if isinstance(value, str) else ""
    if not text:
        raise ValueError(f"{field} is required")
    if len(text) > limit:
        raise ValueError(f"{field} must be at most {limit} characters")
    return text


def _whole(data: Any, field: str, low: int, high: int, default: int) -> int:
    value = data.get(field, default) if isinstance(data, dict) else default
    try:
        number = int(value)
    except (TypeError, ValueError):
        raise ValueError(f"{field} must be a whole number") from None
    if number < low or number > high:
        raise ValueError(f"{field} must be from {low} to {high}")
    return number


def _stats(raw: Any) -> dict[str, Any]:
    """The bestiary profile the group was added with, if any: its known stats only."""
    if not isinstance(raw, dict):
        return {}
    stats: dict[str, Any] = {}
    for key, value in raw.items():
        if key not in ALL_OVERRIDE_STAT_KEYS:
            continue
        if key == ARMOUR_SAVE_STAT_KEY:
            stats[key] = value if isinstance(value, int) and 1 <= value <= 6 else None
            continue
        try:
            stats[key] = max(0, min(10, int(value)))
        except (TypeError, ValueError):
            continue
    return stats


def new_group_request(data: Any) -> dict[str, Any]:
    """A group as `neutral-groups/` sends it: its name alone (ValueError)."""
    return {"name": _text(data, "name", 60)}


def creatures_request(data: Any) -> dict[str, Any]:
    """Creatures as `neutral-groups/<key>/ {add}` sends them: their type, how many, their wounds and the bestiary
    profile they came with, if any (ValueError)."""
    return {
        "creature_type": _text(data, "creature_type", 80),
        "count": _whole(data, "count", 1, MAX_CREATURES, 1),
        "wounds": _whole(data, "wounds", 1, 10, 1),
        "stats": _stats(data.get("stats") if isinstance(data, dict) else None),
    }


def _index(key: str) -> int:
    try:
        return int(key.rsplit("-", 1)[-1].lstrip("n"))
    except ValueError:
        return 0


def add_group(battle: Battle, request: dict[str, Any], actor) -> dict:
    """Add an empty group by its name; its creatures come through `add_creatures`."""
    groups = neutral_groups(battle)
    if len(groups) >= MAX_GROUPS:
        raise Refused(f"A battle holds at most {MAX_GROUPS} creature groups.", code="too_many_groups")
    key = f"n{max((_index(str(group.get('key', ''))) for group in groups), default=0) + 1}"
    battle.neutral_groups_json = [*groups, {"key": key, "name": request["name"], "creatures": []}]
    battle.save(update_fields=["neutral_groups_json"])
    payload = {"group_key": key, "name": request["name"], "round": battle.round}
    return append_event(battle, BattleEvent.TYPE_NEUTRAL_GROUP_ADDED, actor_user=actor, payload=payload)


def _group(groups: list[dict[str, Any]], group_key: str) -> dict[str, Any]:
    for group in groups:
        if group.get("key") == group_key:
            return group
    raise Refused(NOT_FOUND, code="not_found", status=404)


def add_creatures(battle: Battle, group_key: str, request: dict[str, Any], actor) -> dict:
    """`count` creatures of one type in the group, numbered among those of their type when there is more than one
    (Zombie 1, Zombie 2); a lone unnumbered one of the type becomes "<type> 1"."""
    groups = neutral_groups(battle)
    group = _group(groups, group_key)
    creatures = creatures_of(group)
    count, kind = request["count"], request["creature_type"]
    if len(creatures) + count > MAX_CREATURES:
        raise Refused(f"A group holds at most {MAX_CREATURES} creatures.", code="too_many_creatures")
    same = [creature for creature in creatures if creature_type(group, creature) == kind]
    if len(same) == 1 and same[0].get("name") == kind:
        same[0]["name"] = f"{kind} 1"
    first_key = max((_index(str(creature.get("key", ""))) for creature in creatures), default=0) + 1
    numbered = len(same) + count > 1
    added = [
        {
            "key": f"{group_key}-{first_key + n}",
            "name": f"{kind} {len(same) + n + 1}" if numbered else kind,
            "creature_type": kind,
            "stats": request["stats"],
            "max_wounds": request["wounds"],
            "status": STANDING,
            "wounds": request["wounds"],
        }
        for n in range(count)
    ]
    group["creatures"] = [*creatures, *added]
    battle.neutral_groups_json = groups
    battle.save(update_fields=["neutral_groups_json"])
    payload = {"group_key": group_key, "group_name": group.get("name"), "creature_type": kind, "count": count}
    payload |= {"creature_keys": [creature["key"] for creature in added], "round": battle.round}
    return append_event(battle, BattleEvent.TYPE_NEUTRAL_CREATURE_ADDED, actor_user=actor, payload=payload)


def remove_group(battle: Battle, group_key: str) -> None:
    groups = neutral_groups(battle)
    _group(groups, group_key)
    battle.neutral_groups_json = [group for group in groups if group.get("key") != group_key]
    battle.save(update_fields=["neutral_groups_json"])


def find_creature(groups: list[dict[str, Any]], creature_key: str) -> tuple[dict[str, Any], dict[str, Any]]:
    for group in groups:
        for creature in group.get("creatures", []):
            if isinstance(creature, dict) and creature.get("key") == creature_key:
                return group, creature
    raise Refused(NOT_FOUND, code="not_found", status=404)


def creature_change_request(data: Any) -> dict[str, Any]:
    """`neutral-creatures/<key>/`: a new status, wounds, or both (ValueError)."""
    change: dict[str, Any] = {}
    if isinstance(data, dict) and "status" in data:
        if data["status"] not in CREATURE_STATUSES:
            raise ValueError("status must be standing, knocked_down, stunned or out_of_action")
        change["status"] = data["status"]
    if isinstance(data, dict) and "wounds" in data:
        change["wounds"] = _whole(data, "wounds", 0, 10, 0)
    if not change:
        raise ValueError("Send a status or wounds")
    return change


def _ooa_event(battle: Battle, group: dict, creature: dict, out_of_action: bool, actor) -> dict:
    neutral = {"key": creature["key"], "name": creature.get("name"), "group_key": group.get("key")}
    payload = {"neutral": neutral, "out_of_action": out_of_action, "round": battle.round}
    return append_event(battle, BattleEvent.TYPE_NEUTRAL_OOA_SET, actor_user=actor, payload=payload)


def change_creature(battle: Battle, creature_key: str, change: dict[str, Any], actor) -> tuple[bool, list[dict]]:
    """Set a creature's status or wounds: whether anything changed, and the out-of-action event when it went out
    of action or came back."""
    groups = neutral_groups(battle)
    group, creature = find_creature(groups, creature_key)
    before = dict(creature)
    creature.update(change)
    if creature == before:
        return False, []
    battle.neutral_groups_json = groups
    battle.save(update_fields=["neutral_groups_json"])
    was_out, is_out = before.get("status") == OUT_OF_ACTION, creature.get("status") == OUT_OF_ACTION
    events = [_ooa_event(battle, group, creature, is_out, actor)] if was_out != is_out else []
    return True, events


def take_out(battle: Battle, creature_key: str) -> tuple[dict[str, Any], dict[str, Any], bool]:
    """A kill's victim: the creature, its group, and whether the kill took it out of action (it wasn't already)."""
    groups = neutral_groups(battle)
    group, creature = find_creature(groups, creature_key)
    if creature.get("status") == OUT_OF_ACTION:
        return group, creature, False
    creature["status"] = OUT_OF_ACTION
    battle.neutral_groups_json = groups
    battle.save(update_fields=["neutral_groups_json"])
    return group, creature, True


def put_back(battle: Battle, creature_key: str) -> None:
    """An undone kill's victim stands again, if it is still out of action and still in the battle."""
    groups = neutral_groups(battle)
    try:
        _group_of, creature = find_creature(groups, creature_key)
    except Refused:
        return
    if creature.get("status") == OUT_OF_ACTION:
        creature["status"] = STANDING
        battle.neutral_groups_json = groups
        battle.save(update_fields=["neutral_groups_json"])


def stand_up_creatures(battle: Battle) -> list[dict[str, str]]:
    """A new round's step for every creature (knocked down stands, stunned is knocked down): each changed one's
    `{neutral_key, status}` (its new status). The caller saves the battle."""
    groups = neutral_groups(battle)
    changed: list[dict[str, str]] = []
    for group in groups:
        for creature in group.get("creatures", []):
            if not isinstance(creature, dict):
                continue
            if creature.get("status") == KNOCKED_DOWN:
                creature["status"] = STANDING
            elif creature.get("status") == STUNNED:
                creature["status"] = KNOCKED_DOWN
            else:
                continue
            changed.append({"neutral_key": str(creature.get("key", "")), "status": creature["status"]})
    if changed:
        battle.neutral_groups_json = groups
    return changed
