"""The season: the first evening, then the battle turns with what happens between them, and the pages read after
each turn."""

import random

from . import extras
from .battle import fight_rounds, finish, open_battle, start
from .client import Recorder, Refusal
from .postbattle import post_battle
from .reads import read_pages
from .setup import CAST, World, buy_spare, found_campaign, hire_sword, raise_warband, rare_search, register

# who fights each turn, by turn mod 5: games of 2, 3 or 4 players; "R" is a result reported instead of played
SHAPES = ((2, 2, 2), (3, 3), (4, 2), (2, 2, "R"), (2, 2, 2))


def first_evening(world: World) -> list[dict]:
    found_campaign(world)
    items = world.owner().get(f"items/?campaign_id={world.campaign_id}")
    for handle, _name, slug, warband in CAST:
        world.units[handle] = raise_warband(world, handle, slug, warband)
        hire_sword(world, handle, world.units[handle])
        rare_search(world, handle, world.units[handle], items)
        buy_spare(world, handle, items)
    return items


def _scenario(world: World, players: int) -> dict | None:
    try:
        drawn = world.owner().post(world.camp("scenarios/random/"))
    except Refusal as refusal:
        world.notes.append(f"random scenario: {refusal}")
        return None
    scenario = drawn.get("scenario", {})
    if players == 2 and scenario.get("players") == "multiplayer":
        return None
    return {"scenario_id": scenario.get("id"), "name": scenario.get("name")}


def play_battle(world: World, players: list[str], number: int, roll_type: str) -> int | None:
    rng = world.rng
    try:
        fight = open_battle(world, players, _scenario(world, len(players)))
        start(world, fight)
        fight_rounds(world, fight, rng.randint(3, 6), with_creatures=number % 4 == 0)
        finish(world, fight)
    except Refusal as refusal:
        world.notes.append(f"battle {number} stopped: {refusal}")
        return None
    world.rec.phase = "postbattle"
    for handle in rng.sample(players, k=len(players)):
        try:
            post_battle(world, fight, handle, roll_type)
        except Refusal as refusal:
            world.notes.append(f"post battle of battle {number} ({handle}) stopped: {refusal}")
    world.rec.phase = "battle"
    world.fought = players
    return fight.battle_id


def play(rec: Recorder, rng: random.Random, run: str, turns: int) -> World:
    rec.phase, rec.turn = "setup", 0
    world = register(rec, run, rng)
    world.rec = rec
    items = first_evening(world)
    roll_type = world.owner().get(world.camp())["hero_death_roll"]
    rec.phase = "read"
    read_pages(world, None)
    number, latest, changed = 0, None, False
    for turn in range(1, turns + 1):
        rec.turn = turn
        handles = list(world.players)
        rng.shuffle(handles)
        shape = SHAPES[(turn - 1) % len(SHAPES)]
        rec.phase = "battle"
        cursor = 0
        for size in shape:
            if size == "R":
                rec.phase = "extra"
                extras.try_extra(world, "reported result", extras.reported_result, handles[cursor], handles[cursor + 1])
                rec.phase = "battle"
                cursor += 2
                continue
            players = handles[cursor : cursor + size]
            cursor += size
            number += 1
            latest = play_battle(world, players, number, roll_type) or latest
        rec.phase = "extra"
        if turn == 1:
            extras.try_extra(world, "take places", extras.take_places, handles[:4])
        if turn in (2, 8):
            extras.try_extra(world, "bounty", extras.post_bounty, handles[0], handles[1])
        if turn >= 3:
            extras.try_extra(world, "settle bounties", extras.settle_bounties)
        if turn in (3, 9, 13):
            extras.try_extra(world, "trade", extras.trade, handles[2], handles[3])
        if turn == 5:
            extras.try_extra(world, "dismiss", extras.dismiss_hero, handles[4])
        if turn == 6:
            extras.try_extra(world, "settings", lambda w: w.owner().patch(w.camp(), {"max_hired_swords": 4}))
        if turn == 7 and latest and not changed:
            extras.try_extra(world, "change result", extras.change_result, latest)
            changed = True
        if turn % 4 == 0:
            extras.try_extra(world, "take places", extras.take_places, handles[:2])
        extras.try_extra(world, "chat", extras.chat, handles[0], f"Turn {turn}: good games all.")
        for handle in handles[:2]:
            try:
                buy_spare(world, handle, items)
                rare_search(world, handle, world.units.get(handle, {}), items)
            except Refusal as refusal:
                world.notes.append(f"shopping: {refusal}")
        rec.phase = "read"
        read_pages(world, latest, getattr(world, "fought", None))
        print(f"turn {turn}: {len(rec.calls)} calls", flush=True)
    return world
