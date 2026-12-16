"""A player's post battle, as the three steps take it: the draft autosaved as he goes, Injuries locked in (each unit
taken out rolls on the D100 or, for henchmen, a D6; Dead marks the kill), Experience (the server's suggestions, each
level-up rolled, a group's Lad's Got Talent promoted when it comes up), Explore (the dice, finds and upkeep), then camp:
the treasure sold, a veteran or two, a buy, and a waiting skill picked from the hero's card."""

import random
from typing import Any

from apps.battles.services.injuries import describe_roll
from apps.campaigns.demo.battles import GROUP_ROLLS, HERO_ROLLS, label

from .battle import Fight
from .client import Refusal
from .setup import World

HERO_ADVANCES = ("WS", "BS", "S", "I", "A", "Ld", "Skill", "W", "T")
GROUP_ADVANCES = ("WS", "BS", "I", "Ld", "S", "A")


def _injury(rng: random.Random, kind: str, roll_type: str) -> list[dict]:
    if kind in ("henchman", "hireling"):  # hired swords roll a D6, as henchmen do
        roll_type, rolls = "d6", [rng.randint(1, 6)]
    elif roll_type == "d100":
        rolls = [rng.randint(1, 100)]
    else:
        roll_type, rolls = "d66", [rng.randint(1, 6), rng.randint(1, 6)]
    return [{"roll_type": roll_type, "rolls": rolls, **describe_roll(roll_type, rolls)}]


def _advances(world: World, key: str, level_ups: int, talent_done: set) -> list[dict]:
    rng, info = world.rng, world.info.get(key, {})
    group = key.startswith("henchman:")
    chosen = []
    for _ in range(level_ups):
        if group and info.get("group_id") not in talent_done and rng.random() < 0.15:
            talent_done.add(info.get("group_id"))
            chosen.append({"id": "LGT", "label": "Lad's got talent", "rolls": [6, 4], "talent_for": key})
            continue
        advance = rng.choice(GROUP_ADVANCES if group else HERO_ADVANCES)
        rolls = (GROUP_ROLLS if group else HERO_ROLLS).get(advance, [3, 4])
        chosen.append({"id": advance, "label": label(advance), "rolls": list(rolls)})
    return chosen


def _promote(world: World, handle: str, advance: dict) -> None:
    """The offer the Experience tab reads for a group's Lad's Got Talent, his lists picked from it."""
    player = world.players[handle]
    key = advance.pop("talent_for")
    group_id = world.info[key]["group_id"]
    offer = player.get(f"warbands/{player.warband_id}/henchmen-groups/{group_id}/promote/")
    lists = list(offer["skill_lists"])
    pick = offer.get("pick", 2)
    advance["promote"] = {"henchman_id": int(key.split(":")[1]), "skill_lists": lists[:pick], "dismiss_hero_id": None}


def _results(world: World, fight: Fight, handle: str, suggested: dict, roll_type: str) -> dict[str, dict]:
    rng = world.rng
    results: dict[str, dict] = {}
    talent_done: set = set()
    advanced_groups: set = set()
    for key, suggestion in suggested["unit_results"].items():
        kind = key.split(":")[0]
        info = world.info.get(key, {})
        out = key in fight.out.get(handle, set())
        rolls = _injury(rng, kind, roll_type) if out else []
        dead = bool(rolls) and bool(rolls[-1].get("dead_suggestion"))
        result: dict[str, Any] = {
            "unit_name": info.get("unit_name", key),
            "unit_kind": kind,
            "unit_type": info.get("unit_type", ""),
            "group_name": info.get("group_name", ""),
            "out_of_action": out,
            "kill_count": sum(1 for _, killer, _ in fight.kills if killer == key),
            "xp_earned": 0 if dead and kind != "henchman" else suggestion["xp_earned"],
            "dead": dead,
            "special_ids": [],
            "serious_injury_rolls": rolls,
        }
        level_ups = 0 if dead else suggestion.get("level_ups", 0)
        group_id = info.get("group_id")
        if level_ups and not (kind == "henchman" and group_id in advanced_groups):
            result["advances"] = _advances(world, key, level_ups, talent_done)
            advanced_groups.add(group_id)
            for advance in result["advances"]:
                if advance["id"] == "LGT":
                    try:
                        _promote(world, handle, advance)
                    except (Refusal, KeyError) as error:
                        world.notes.append(f"talent offer: {error}")
                        advance["id"], advance["label"] = "WS", label("WS")
                        advance.pop("talent_for", None)
        results[key] = result
    return results


def post_battle(world: World, fight: Fight, handle: str, roll_type: str) -> None:
    rng, player = world.rng, world.players[handle]
    url = fight.url
    state = player.get(f"{url}state/?view=postbattle")
    suggested = state["suggested_postbattle"]
    results = _results(world, fight, handle, suggested, roll_type)
    dice = [rng.randint(1, 6) for _ in range(suggested["exploration"]["dice_count"])]
    upkeep = {key: {**entry, "paid": True} for key, entry in suggested.get("upkeep", {}).get("entries", {}).items()}
    gold = rng.choice((0, 0, 5, 10, 20, -5))
    draft = {
        "exploration": {"dice_values": dice, "resource_id": world.resource[handle]},
        "finds": {"gold_crowns": gold, "items": []},
        "upkeep": {"pay_upkeep": True, "entries": upkeep},
        "unit_results": results,
    }
    # the autosave as the injuries are rolled, then each step's Next
    player.post(f"{url}postbattle/", {"postbattle_json": draft})
    for step in ("injuries", "xp", "explore"):
        answer = player.post(f"{url}postbattle-step/", {"step": step, "postbattle_json": draft})
        for warning in (answer or {}).get("warnings", []) if isinstance(answer, dict) else []:
            world.notes.append(f"{step} warning ({handle}): {warning.get('code')}: {warning.get('message')}")
    for key, result in results.items():
        if result["dead"]:
            world.dead.add(key)
    camp(world, handle, fight)


def camp(world: World, handle: str, fight: Fight) -> None:
    rng, player = world.rng, world.players[handle]
    wid = player.warband_id
    player.get(f"warbands/{wid}/battles/{fight.battle_id}/still-to-do/")
    for resource in player.get(f"warbands/{wid}/resources/"):
        if resource["is_default"] and resource["amount"] > 0 and rng.random() < 0.7:
            quantity = rng.randint(1, resource["amount"])
            player.post(
                f"warbands/{wid}/resources/{resource['id']}/sell/", {"quantity": quantity, "price": 35 * quantity}
            )
    if rng.random() < 0.3:
        groups = [
            g
            for g in player.get(f"warbands/{wid}/sheet/")["henchmen_groups"]
            if any(not m.get("dead") for m in g.get("henchmen", []))
        ]
        if groups:
            group = rng.choice(groups)
            entries = [{"id": m["id"]} for m in group["henchmen"] if not m.get("dead")] + [{"name": world.name()}]
            player.patch(f"warbands/{wid}/henchmen-groups/{group['id']}/", {"henchmen": entries})
    pick_skills(world, handle)


def pick_skills(world: World, handle: str) -> None:
    """A hero with a skill to choose picks one from his first list, from his card."""
    player = world.players[handle]
    wid = player.warband_id
    sheet = player.get(f"warbands/{wid}/sheet/")
    groups = None
    for hero in sheet["heroes"]:
        if not hero.get("pending_skills"):
            continue
        if groups is None:
            groups = player.get(f"skill-groups/?campaign_id={world.campaign_id}")
        held = {skill["id"] for skill in hero.get("skills", [])}
        choices = [
            skill_id
            for group in groups
            if group.get("name") in (hero.get("available_skills") or [])
            for skill_id in group.get("skill_ids", [])
            if skill_id not in held
        ]
        if not choices:
            world.notes.append(f"{handle}: no skill to pick for {hero['name']} from {hero.get('available_skills')}")
            continue
        body = {"skill_ids": sorted(held) + [world.rng.choice(choices)], "pending_skills": hero["pending_skills"] - 1}
        player.patch(f"warbands/{wid}/heroes/{hero['id']}/", body)
