"""What happens between battles: encampments and districts taken, a trade, bounties posted, claimed and paid, a
reported result, a hero dismissed, a setting changed, a result changed, the chat."""

from datetime import date, timedelta
from typing import Any

from .client import Refusal
from .setup import World


def take_places(world: World, handles: list[str]) -> None:
    rng = world.rng
    groups = world.owner().get(world.camp("encampment-groups/"))
    camps = [camp for group in groups.get("groups", []) for camp in group.get("encampments", [])]
    districts = world.owner().get(world.camp("map/")).get("districts", [])
    for handle in handles:
        player = world.players[handle]
        if camps:
            camp = rng.choice(camps)
            player.post(world.camp(f"encampments/{camp['id']}/take/"), {"warband_id": player.warband_id})
        if districts:
            district = rng.choice(districts)
            player.post(world.camp(f"map/districts/{district['id']}/take/"), {"warband_id": player.warband_id})


def trade(world: World, seller: str, buyer: str) -> None:
    """The seller's stash item (or nothing but gold) for the buyer's gold; both lock and it completes."""
    rng = world.rng
    s, b = world.players[seller], world.players[buyer]
    base = world.camp("trade-requests/")
    opened = b.post(base, {"target_user_id": s.user_id})
    url = f"{base}{opened['id']}/"
    s.post(f"{url}accept/")
    stash = s.get(f"warbands/{s.warband_id}/items/")
    rows = stash if isinstance(stash, list) else stash.get("items", [])
    items = [{"id": row["id"], "quantity": 1} for row in rows[:1]]
    s.post(f"{url}offer/", {"gold": 0, "items": items})
    sheet = b.get(f"warbands/{b.warband_id}/sheet/")
    trader = next((hero["id"] for hero in sheet["heroes"] if hero.get("trading_action")), None)
    b.post(f"{url}offer/", {"trader_id": trader, "gold": rng.randint(3, 15), "items": []})
    b.post(f"{url}lock/")
    s.post(f"{url}lock/")


def post_bounty(world: World, poster: str, target: str) -> int | None:
    p, t = world.players[poster], world.players[target]
    heroes = t.get(f"warbands/{t.warband_id}/sheet/")["heroes"]
    if not heroes:
        return None
    hero = max(heroes, key=lambda row: row.get("xp") or 0)
    body = {"hero_id": hero["id"], "amount": 25, "note": "Bring me his head."}
    return int(p.post(world.camp("bounties/"), body)["id"])


def settle_bounties(world: World) -> None:
    """Any open bounty with a claimant's kill on record is claimed and paid."""
    owner = world.owner()
    listing = owner.get(world.camp("bounties/"))
    rows = listing if isinstance(listing, list) else listing.get("bounties", [])
    for bounty in rows:
        if bounty.get("status") != "open" or any(claim["status"] == "pending" for claim in bounty.get("claims", [])):
            continue
        poster_id = bounty["posted_by"]["user_id"]
        for player in world.players.values():
            if player.user_id == poster_id or bounty["target"]["warband_id"] == player.warband_id:
                continue
            candidates = player.get(world.camp(f"bounties/{bounty['id']}/candidates/"))
            options = candidates if isinstance(candidates, list) else candidates.get("candidates", [])
            if not options:
                continue
            kills = [option for option in options if option.get("kill_id")]
            if not kills:
                continue
            made = player.post(world.camp(f"bounties/{bounty['id']}/claims/"), {"kill_id": kills[0]["kill_id"]})
            poster = next(p for p in world.players.values() if p.user_id == poster_id)
            claim_id = max(
                claim["id"] for claim in made.get("claims", [made])
            )  # the answer is the bounty, its claims in it
            poster.post(world.camp(f"bounties/{bounty['id']}/claims/{claim_id}/accept/"))
            break


def reported_result(world: World, reporter: str, opponent: str) -> None:
    r, o = world.players[reporter], world.players[opponent]
    body = {
        "participant_user_ids": [o.user_id],
        "scenario": "Breakthrough",
        "battle_date": (date.today() - timedelta(days=1)).isoformat(),
        "winner_warband_ids": [r.warband_id],
    }
    reported = r.post(world.camp("battles/report-result/"), body)
    o.post(world.camp(f"battles/{reported['battle']['id']}/approve-result/"))


def dismiss_hero(world: World, handle: str) -> None:
    player = world.players[handle]
    heroes = [
        hero for hero in player.get(f"warbands/{player.warband_id}/sheet/")["heroes"] if not hero.get("is_leader")
    ]
    if heroes:
        hero = min(heroes, key=lambda row: row.get("xp") or 0)
        player.delete(f"warbands/{player.warband_id}/heroes/{hero['id']}/")


def change_result(world: World, battle_id: int) -> None:
    owner = world.owner()
    url = world.camp(f"battles/{battle_id}/change-result/")
    choices = owner.get(url)
    warbands = [row["id"] for row in choices.get("warbands", [])]
    winners = [row["id"] for row in choices.get("warbands", []) if row.get("result") == "won"]
    if not warbands:
        world.notes.append(f"change-result choices: {str(choices)[:300]}")
        return
    new_winners = [w for w in warbands if w not in winners][:1]
    owner.post(url, {"winners": new_winners, "losers": [w for w in warbands if w not in new_winners]})


def chat(world: World, handle: str, text: str) -> None:
    world.players[handle].post(world.camp("messages/"), {"body": text})


def try_extra(world: World, label: str, action: Any, *args: Any) -> None:
    try:
        action(world, *args)
    except Refusal as refusal:
        world.notes.append(f"{label}: {refusal}")
    except (KeyError, TypeError, StopIteration) as error:
        world.notes.append(f"{label}: script couldn't follow the answer ({error!r})")
