"""One battle as its players play it: made by one player, joined by the rest, the game's start rolled, started, fought
round by round (statuses, wounds, notes, kills by melee, shooting and magic, a creature group now and then, the
happenings rolled each turn, the rounds moved on by asking and agreeing or forced), each player ending his own fight,
the last confirming the results."""

import random
from dataclasses import dataclass, field
from typing import Any

from .client import Refusal
from .setup import World

HOWS = ("melee", "melee", "melee", "shooting", "shooting", "magic", "other")
STATUSES = ("knocked_down", "stunned", None)


@dataclass
class Fight:
    battle_id: int
    players: list[str]
    url: str
    keys: dict[str, list[str]] = field(default_factory=dict)  # player -> his units in the battle
    out: dict[str, set[str]] = field(default_factory=dict)  # player -> his units out of action
    kills: list[tuple[str, str, str]] = field(default_factory=list)  # (killer player, killer key, victim key)
    winners: list[str] = field(default_factory=list)
    neutral_keys: list[str] = field(default_factory=list)


def roster_keys(world: World, handle: str) -> list[str]:
    """His living units' battle keys, from his warband sheet (the page he'd look at)."""
    player = world.players[handle]
    sheet = player.get(f"warbands/{player.warband_id}/sheet/")
    keys = []
    for kind, rows in (("hero", sheet["heroes"]), ("hireling", sheet["hirelings"])):
        for row in rows:
            if not row.get("dead"):
                keys.append(f"{kind}:{row['id']}")
                world.info[keys[-1]] = {
                    "unit_name": row["name"],
                    "unit_type": row.get("unit_type") or "",
                    "group_name": "",
                    "group_id": None,
                }
    for group in sheet["henchmen_groups"]:
        for member in group.get("henchmen", []):
            if not member.get("dead"):
                keys.append(f"henchman:{member['id']}")
                world.info[keys[-1]] = {
                    "unit_name": member["name"],
                    "unit_type": group.get("unit_type") or "",
                    "group_name": group["name"],
                    "group_id": group["id"],
                }
    return keys


def _charts(world: World, when: str) -> list[dict]:
    charts = world.owner().get(world.camp("campaign-charts/"))
    rows = charts if isinstance(charts, list) else charts.get("charts", [])
    return [chart for chart in rows if chart.get("battle_roll") == when]


def _faces(rng: random.Random, dice: str) -> list[int]:
    if dice == "D66":
        return [rng.randint(1, 6), rng.randint(1, 6)]
    if dice in ("2D6", "3D6"):
        return [rng.randint(1, 6) for _ in range(int(dice[0]))]
    if dice == "D3":
        return [rng.randint(1, 3)]
    if dice == "D100":
        return [rng.randint(1, 100)]
    return [rng.randint(1, 6)]


def open_battle(world: World, players: list[str], scenario: dict | None) -> Fight:
    creator, *others = players
    me = world.players[creator]
    body: dict[str, Any] = {"participant_user_ids": [world.players[p].user_id for p in others]}
    if scenario:
        body |= {"scenario_id": scenario["scenario_id"], "scenario": scenario["name"]}
    else:
        body["scenario"] = "Street Fight"
    created = me.post(world.camp("battles/"), body)
    battle_id = int(created["battle"]["id"])
    fight = Fight(battle_id, players, world.camp(f"battles/{battle_id}/"))
    for handle in others:
        world.players[handle].post(f"{fight.url}join/")
    for handle in players:
        keys = roster_keys(world, handle)
        fight.keys[handle], fight.out[handle] = keys, set()
        config = {"selected_unit_keys_json": keys, "unit_information_json": {}, "custom_units_json": []}
        world.players[handle].post(f"{fight.url}config/", config)
        world.players[handle].get(f"{fight.url}state/")
    return fight


def start(world: World, fight: Fight) -> None:
    rng = world.rng
    for chart in _charts(world, "game_start")[:1]:
        roller = world.players[rng.choice(fight.players)]
        roller.post(
            f"{fight.url}chart-rolls/", {"chart_id": chart["id"], "faces": _faces(rng, chart.get("dice") or "D6")}
        )
    for handle in fight.players:
        world.players[handle].post(f"{fight.url}ready/", {"ready": True})
    world.players[fight.players[0]].post(f"{fight.url}start/")
    world.players[fight.players[0]].get(f"{fight.url}rosters/")


def _standing(fight: Fight, handle: str) -> list[str]:
    return [key for key in fight.keys[handle] if key not in fight.out[handle]]


def _routed(fight: Fight, handle: str) -> bool:
    return len(fight.out[handle]) * 4 >= max(len(fight.keys[handle]), 1)


def fight_rounds(world: World, fight: Fight, rounds: int, with_creatures: bool) -> None:
    rng = world.rng
    each_turn = _charts(world, "each_turn")
    creator = world.players[fight.players[0]]
    if with_creatures:
        creator.post(f"{fight.url}neutral-groups/", {"name": "Carrion swarm"})
        creator.post(f"{fight.url}neutral-groups/n1/", {"add": {"creature_type": "Giant Rat", "count": 3}})
        fight.neutral_keys = ["n1-1", "n1-2", "n1-3"]
    for number in range(rounds):
        if number:
            _next_round(world, fight, number)
        for chart in each_turn[:1]:
            for handle in fight.players:
                world.players[handle].post(
                    f"{fight.url}chart-rolls/",
                    {"chart_id": chart["id"], "faces": _faces(rng, chart.get("dice") or "D6")},
                )
        for handle in fight.players:
            player = world.players[handle]
            standing = _standing(fight, handle)
            if not standing:
                continue
            # a couple of statuses and a wound, as the cards are tapped
            for key in rng.sample(standing, k=min(2, len(standing))):
                status = rng.choice(STATUSES)
                player.post(f"{fight.url}config/", {"unit_information_patch": {key: {"status": status}}})
            if rng.random() < 0.3:
                key = rng.choice(standing)
                player.post(
                    f"{fight.url}config/",
                    {"unit_information_patch": {key: {"current_wounds": 0, "notes": "Took a hit by the well."}}},
                )
            # one or two take-downs
            for _ in range(rng.choice((0, 1, 1, 2))):
                _kill(world, fight, handle)
            if fight.neutral_keys and rng.random() < 0.4:
                victim = fight.neutral_keys.pop()
                killer = rng.choice(_standing(fight, handle) or standing)
                player.post(
                    f"{fight.url}unit-kill/",
                    {"killer_unit_key": killer, "victim_neutral_key": victim, "how": "melee", "earned_xp": True},
                )
        if any(_routed(fight, handle) for handle in fight.players) and number >= 2:
            break
        for handle in rng.sample(fight.players, k=1):
            world.players[handle].get(f"{fight.url}state/")


def _kill(world: World, fight: Fight, handle: str) -> None:
    rng = world.rng
    killers = _standing(fight, handle)
    enemies = [(other, key) for other in fight.players if other != handle for key in _standing(fight, other)]
    if not killers or not enemies:
        return
    victim_player, victim = rng.choice(enemies)
    killer = rng.choice(killers)
    body = {"killer_unit_key": killer, "victim_unit_key": victim, "how": rng.choice(HOWS), "earned_xp": True}
    world.players[handle].post(f"{fight.url}unit-kill/", body)
    fight.out[victim_player].add(victim)
    fight.kills.append((handle, killer, victim))
    if rng.random() < 0.05:  # a mis-tap, undone from the feed
        state = world.players[handle].get(f"{fight.url}state/")
        mine = [event for event in state.get("events", []) if event.get("type") == "unit_kill_recorded"]
        if mine:
            event_id = mine[-1]["id"]
            try:
                world.players[handle].post(f"{fight.url}events/{event_id}/void/")
                fight.out[victim_player].discard(victim)
                fight.kills.pop()
            except Refusal as refusal:
                world.notes.append(f"undo refused: {refusal}")


def _next_round(world: World, fight: Fight, number: int) -> None:
    """Every other round asked and agreed to; else the creator moves it on."""
    if number % 2:
        asker, *rest = fight.players
        world.players[asker].post(f"{fight.url}round/", {"action": "ask"})
        for handle in rest:
            world.players[handle].post(f"{fight.url}round/", {"action": "agree"}, expect=True)
        state = world.players[asker].get(f"{fight.url}state/")
        if state.get("battle", state).get("round_request"):
            world.players[asker].post(f"{fight.url}round/", {"action": "force"})
    else:
        world.players[fight.players[0]].post(f"{fight.url}round/", {"action": "force"})


def finish(world: World, fight: Fight) -> None:
    """The warband with the fewest out of action wins; one player a game leaves early with an out of action by hand."""
    rng = world.rng
    score = {handle: len(fight.out[handle]) / max(len(fight.keys[handle]), 1) for handle in fight.players}
    best = min(score.values())
    fight.winners = [handle for handle in fight.players if score[handle] == best][:1]
    order = list(fight.players)
    rng.shuffle(order)
    for handle in order:
        standing = _standing(fight, handle)
        if standing and rng.random() < 0.3:  # one taken out with no kill on record (fell off a roof)
            key = rng.choice(standing)
            world.players[handle].post(f"{fight.url}unit-ooa/", {"unit_key": key, "out_of_action": True})
            fight.out[handle].add(key)
        result = "won" if handle in fight.winners else "lost"
        world.players[handle].post(f"{fight.url}finish-mine/", {"result": result})
    last = world.players[order[-1]]
    winners = [world.players[h].warband_id for h in fight.winners]
    losers = [world.players[h].warband_id for h in fight.players if h not in fight.winners]
    last.post(f"{fight.url}results/", {"winners": winners, "losers": losers})
