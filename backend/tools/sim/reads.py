"""The pages players open between battles, each read as the player who'd open it: the overview's pieces, every
warband's page (its owner's and a rival's view), the reference lists, the map and encampments, the latest battle's
record. A refusal here is a finding, never a stop."""

from .client import Refusal
from .setup import World

CAMPAIGN_READS = (
    "",
    "players/",
    "active-battles/",
    "battles/?open=1",
    "chronicle/",
    "battle-history/",
    "top-killers/",
    "map/",
    "encampment-groups/",
    "bounties/",
    "trade-requests/",
    "campaign-rules/",
    "campaign-charts/",
    "scenarios/",
    "messages/",
    "battles/pairings/",
    "members/",
    "location-groups/",
    "resources/",
    "preset/",
)
WARBAND_READS = (
    "sheet/",
    "summary/",
    "battles/",
    "logs/",
    "fallen/",
    "health/",
    "who-can/",
    "template/",
    "record/",
    "resources/",
    "items/",
)
REFERENCE_READS = (
    "items/?campaign_id={c}",
    "skill-groups/?campaign_id={c}",
    "spells/?campaign_id={c}",
    "special/?campaign_id={c}",
    "hired-swords/?campaign_id={c}",
    "dramatis-personae/?campaign_id={c}",
    "warband-templates/?campaign_id={c}",
    "bestiary/?campaign_id={c}",
    "races/?campaign_id={c}",
    "accolades/",
    "notifications/",
    "campaigns/",
)


def _read(world: World, handle: str, path: str) -> object:
    try:
        return world.players[handle].get(path)
    except Refusal as refusal:
        world.notes.append(f"read refused: {refusal}")
        return None


def read_pages(world: World, latest_battle: int | None, fought: list[str] | None = None) -> None:
    rng = world.rng
    handles = list(world.players)
    reader = rng.choice(handles)
    for path in CAMPAIGN_READS:
        manager_only = path in ("active-battles/", "members/")
        _read(world, "p1" if manager_only else reader, world.camp(path))
    for path in REFERENCE_READS:
        _read(world, rng.choice(handles), path.format(c=world.campaign_id))
    for handle, player in world.players.items():
        rival = rng.choice([h for h in handles if h != handle])
        for path in WARBAND_READS:
            _read(world, handle, f"warbands/{player.warband_id}/{path}")
        for path in ("sheet/", "battles/", "fallen/"):
            _read(world, rival, f"warbands/{player.warband_id}/{path}")
    if latest_battle:
        _read(world, reader, world.camp(f"battle-history/{latest_battle}/record/"))
        if fought:
            _read(world, fought[0], world.camp(f"battles/{latest_battle}/state/"))
        for handle in fought or []:
            _read(world, handle, f"warbands/{world.players[handle].warband_id}/battles/{latest_battle}/")
