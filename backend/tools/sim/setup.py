"""The campaign's first evening: six players register, the owner founds the campaign, the rest join by its code, and
each raises a warband from its list the way the raise screen and Recruit as do: the leader and the heroes the gold
allows, two or three henchmen groups, each with kit from his own equipment list, a hired sword, a rare-item search
and a spare in the stash."""

import random
from dataclasses import dataclass, field
from typing import Any

from .client import Player, Recorder, Refusal

# (handle, name, warband type slug, warband name): six different lists
CAST = (
    ("p1", "Ada", "marienburgers", "The Gilded Eels"),
    ("p2", "Bram", "orc-mob", "Da Krusha Boyz"),
    ("p3", "Cleo", "cult-of-the-possessed", "The Eyeless Choir"),
    ("p4", "Dov", "skaven", "Clan Gnawfang"),
    ("p5", "Esme", "undead", "The Pale Court"),
    ("p6", "Finn", "dwarf-treasure-hunters", "Grimbeard's Delvers"),
)
NAMES = (
    "Aldo Bert Cosimo Dag Eckart Fritz Gunter Hal Ivo Jost Kurt Lenz Matz Nils Odo Piet Quin Rolf Sepp Till Udo Volk "
    "Wim Xan Yorick Zed Anse Bolt Crake Dirk Emmer Fenn Grub Hask Isk Jagg Krek Lugg Mog Nakk Ozz Prak Quirk Rikk Skab "
    "Tusk Urgg Vex Wurt Yark Zog"
).split()
GEAR_TYPES = ("Weapon", "Armour")


@dataclass
class Unit:
    key: str  # "hero:12", "henchman:40", "hireling:3"
    name: str
    kind: str
    group_id: int | None = None
    dead: bool = False


@dataclass
class World:
    rng: random.Random
    players: dict[str, Player] = field(default_factory=dict)
    campaign_id: int = 0
    join_code: str = ""
    resource: dict[str, int] = field(default_factory=dict)  # player -> his default resource's id
    notes: list[str] = field(default_factory=list)  # what the script noticed on the way
    names: list[str] = field(default_factory=list)
    units: dict[str, dict[str, "Unit"]] = field(default_factory=dict)  # player -> his units by key
    rec: Any = None
    fought: list[str] = field(default_factory=list)
    dead: set[str] = field(default_factory=set)  # battle keys that rolled Dead
    info: dict[str, dict] = field(default_factory=dict)  # battle key -> name, type, group (from the sheet)

    def owner(self) -> Player:
        return self.players["p1"]

    def name(self) -> str:
        if not self.names:
            self.names = list(NAMES)
            self.rng.shuffle(self.names)
        return self.names.pop()

    def camp(self, path: str = "") -> str:
        return f"campaigns/{self.campaign_id}/{path}"


def register(rec: Recorder, run: str, rng: random.Random) -> World:
    world = World(rng)
    for handle, name, _slug, _warband in CAST:
        player = Player(rec, handle, f"{run}-{handle}@sim.test", name)
        player.register()
        world.players[handle] = player
    return world


def found_campaign(world: World) -> None:
    """Mutiny in Marienburg, its pages on, campaign points and the map, the D100 for heroes' deaths (a departure)."""
    owner = world.owner()
    presets = {row["slug"]: row["id"] for row in owner.get("campaign-presets/")}
    body = {
        "name": "The Drowned Season",
        "preset_id": presets["mutiny-in-marienburg"],
        "enable_campaign_points": True,
        "enable_map": True,
        "hero_death_roll": "d100",
    }
    campaign = owner.post("campaigns/", body)
    world.campaign_id, world.join_code = campaign["id"], campaign["join_code"]
    for handle, player in world.players.items():
        if handle != "p1":
            player.post("campaigns/join/", {"join_code": world.join_code})
    owner.patch(world.camp(), {"in_progress": True})


def _gear(lines: list[dict], fighter_key: str, rng: random.Random, budget: int, picks: int) -> list[tuple[int, int]]:
    """Up to `picks` lines of his lists he may buy (no first-free Dagger, nothing a `who` keeps from him)."""
    open_lines = [
        line
        for line in lines
        if line.get("item")
        and line["item"]["type"] in GEAR_TYPES
        and not line["first_free"]
        and line["cost"]
        and (not line["who"] or fighter_key in str(line["who"]))
    ]
    rng.shuffle(open_lines)
    chosen: list[tuple[int, int]] = []
    for line in open_lines:
        if len(chosen) == picks:
            break
        if line["cost"] <= budget and line["item"]["id"] not in [item for item, _ in chosen]:
            chosen.append((line["item"]["id"], line["cost"]))
            budget -= line["cost"]
    return chosen


def _lines(template: dict, fighter: dict) -> list[dict]:
    lists = {entry["key"]: entry["lines"] for entry in template["lists"]}
    return [line for key in fighter["lists"] for line in lists.get(key, [])]


def raise_warband(world: World, handle: str, slug: str, warband_name: str) -> dict[str, Unit]:
    player, rng = world.players[handle], world.rng
    types = {row["slug"]: row["id"] for row in player.get(world.camp("warband-types/"))}
    warband = player.post(
        "warbands/", {"campaign_id": world.campaign_id, "name": warband_name, "warband_type_id": types[slug]}
    )
    player.warband_id = wid = warband["id"]
    resources = player.get(f"warbands/{wid}/resources/")
    world.resource[handle] = next(row["id"] for row in resources if row["is_default"])
    template = player.get(f"warbands/{wid}/template/")["template"]
    gold = player.get(f"warbands/{wid}/sheet/")["summary"]["gold"]
    units: dict[str, Unit] = {}
    heroes = [f for f in template["fighters"] if f["kind"] == "hero"]
    groups = [f for f in template["fighters"] if f["kind"] == "henchman"]
    reserve = 230  # kept for the henchmen and a hired sword
    hero_count = 0
    for fighter in heroes:
        wanted = fighter["min_count"] or (1 if fighter["cost"] + reserve <= gold else 0)
        wanted = max(
            wanted, min(fighter["max_count"] or 1, 2) if fighter["cost"] * 2 + reserve < gold - 100 else wanted
        )
        for _ in range(wanted):
            if hero_count >= 4 or (fighter["cost"] > gold - reserve and not fighter["min_count"]):
                break
            kit = _gear(_lines(template, fighter), fighter["key"], rng, max(0, gold - fighter["cost"] - reserve), 2)
            create = {"fighter_key": fighter["key"], "name": world.name()}
            purchases = [{"create_index": 0, "item_id": item, "quantity": 1, "price": price} for item, price in kit]
            answer = player.post(
                f"warbands/{wid}/heroes/batch/", {"create": [create], **({"purchases": purchases} if purchases else {})}
            )
            hero = max(answer["units"], key=lambda unit: unit["id"])
            units[f"hero:{hero['id']}"] = Unit(f"hero:{hero['id']}", hero["name"], "hero")
            gold -= fighter["cost"] + sum(price for _, price in kit)
            hero_count += 1
    for fighter in groups[:3]:
        size = max(fighter["group_min"] or 1, min(fighter["group_max"] or 3, rng.randint(2, 3)))
        if fighter["cost"] * size > gold - 20:
            size = max(fighter["group_min"] or 1, (gold - 20) // max(fighter["cost"], 1))
        if size < 1 or fighter["cost"] * size > gold:
            continue
        kit = _gear(_lines(template, fighter), fighter["key"], rng, (gold - fighter["cost"] * size) // size, 1)
        create = {"fighter_key": fighter["key"], "name": f"{fighter['name']} of {world.name()}"}
        create["henchmen"] = [{"name": world.name()} for _ in range(size)]
        purchases = [{"create_index": 0, "item_id": item, "quantity": 1, "price": price} for item, price in kit]
        answer = player.post(
            f"warbands/{wid}/henchmen-groups/batch/",
            {"create": [create], **({"purchases": purchases} if purchases else {})},
        )
        group = max(answer["units"], key=lambda unit: unit["id"])
        for member in group["henchmen"]:
            units[f"henchman:{member['id']}"] = Unit(
                f"henchman:{member['id']}", member["name"], "henchman", group["id"]
            )
        gold -= (fighter["cost"] + sum(price for _, price in kit)) * size
    return units


def hire_sword(world: World, handle: str, units: dict[str, Unit]) -> None:
    """A hired sword anyone may hire, paid in gold he can afford."""
    player = world.players[handle]
    wid = player.warband_id
    gold = player.get(f"warbands/{wid}/summary/")["gold"]
    swords = [
        row
        for row in player.get(f"hired-swords/?campaign_id={world.campaign_id}")
        if row["in_play"]
        and row["for_everyone"]
        and not row["hero_place"]
        and row["hire_fee"]["kind"] == "gold"
        and not row["hire_fee"]["resources"]
        and (row["hire_fee"]["gold"] or 0) + 10 <= gold
        and not row["hire_fee"]["dice"]
    ]
    if not swords:
        world.notes.append(f"{handle}: no hired sword affordable ({gold} gc left)")
        return
    sword = world.rng.choice(swords)
    hired = player.post(
        f"warbands/{wid}/hirelings/hire/", {"source": "hired_sword", "id": sword["id"], "name": world.name()}
    )
    units[f"hireling:{hired['id']}"] = Unit(f"hireling:{hired['id']}", hired["name"], "hireling")


def rare_search(world: World, handle: str, units: dict[str, Unit], items: list[dict]) -> None:
    """A hero searches for a rare item at its usual price: bought when found, the roll kept when not."""
    player, rng = world.players[handle], world.rng
    wid = player.warband_id
    gold = player.get(f"warbands/{wid}/summary/")["gold"]
    heroes = [Unit(f"hero:{row['id']}", row["name"], "hero") for row in player.get(f"warbands/{wid}/sheet/")["heroes"]]
    rare = [
        (item, row)
        for item in items
        for row in item["availabilities"]
        if row["rarity"] and row["for_everyone"] and row["cost"] and not row["dice"] and row["cost"] <= gold
    ]
    if not heroes or not rare:
        return
    item, row = rng.choice(rare)
    hero = rng.choice(heroes)
    roll = rng.randint(1, 6) + rng.randint(1, 6)
    found = roll >= row["rarity"]
    search = {
        "hero_id": int(hero.key.split(":")[1]),
        "roll": roll,
        "modifier": 0,
        "rarity": str(row["rarity"]),
        "success": found,
    }
    if not found:
        player.post(f"warbands/{wid}/rarity-rolls/", {**search, "item_id": item["id"]})
        return
    body = {"item_id": item["id"], "availability_id": row["id"], "target_type": "stash", "rarity_roll": search}
    try:
        player.post(f"warbands/{wid}/purchases/", body)
    except Refusal as refusal:
        world.notes.append(f"rare purchase refused: {refusal}")


def buy_spare(world: World, handle: str, items: list[dict], target: tuple[str, int | None] = ("stash", None)) -> None:
    """A common item at its usual price, into the stash or for a unit."""
    player, rng = world.players[handle], world.rng
    wid = player.warband_id
    gold = player.get(f"warbands/{wid}/summary/")["gold"]
    common = [
        (item, row)
        for item in items
        for row in item["availabilities"]
        if row["rarity"] is None
        and row["for_everyone"]
        and row["cost"]
        and not row["dice"]
        and row["cost"] <= gold // 2
    ]
    if not common:
        return
    item, row = rng.choice(common)
    body: dict[str, Any] = {"item_id": item["id"], "availability_id": row["id"], "target_type": target[0]}
    if target[1] is not None:
        body["target_id"] = target[1]
    player.post(f"warbands/{wid}/purchases/", body)
