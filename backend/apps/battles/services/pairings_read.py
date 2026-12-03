"""Who plays whom, read from the campaign (services/pairings.py weighs it): every active warband of an active member,
its rating, the games it has played and with whom (numbering.py's count), and its player's state between battles
(the overview's readiness: an open battle, his post battle, or fighting one). Six queries, whatever the size."""

from collections import Counter, defaultdict
from itertools import combinations

from django.db.models import Exists, OuterRef

from apps.campaigns.models import CampaignMembership
from apps.users.names import display_name
from apps.warbands.models import Warband
from apps.warbands.services.summary import load_warband_units

from ..models import BattleParticipant
from .numbering import counted
from .pairings import FIGHTING, INVITED, POST, PREBATTLE, READY, Met, Side, pairings_payload
from .setup import busy_participations


def active_warbands(campaign_id: int) -> list[Warband]:
    """The campaign's warbands whose player is still a member and still has an account (one query)."""
    member = CampaignMembership.objects.filter(campaign_id=campaign_id, user_id=OuterRef("user_id"))
    rows = Warband.objects.filter(campaign_id=campaign_id, in_workshop=False, deleted_at__isnull=True)
    rows = rows.filter(Exists(member), user__is_active=True).select_related("user", "warband_type")
    return list(rows.only("id", "name", "user_id", "user__first_name", "warband_type__name").order_by("id"))


def games_together(campaign_id: int, warband_ids: list[int]) -> tuple[Counter[int], Met]:
    """Each warband's games played, and each pair's games played together (one query)."""
    places = counted(BattleParticipant.objects.filter(battle__campaign_id=campaign_id, warband_id__in=warband_ids))
    battles: defaultdict[int, set[int]] = defaultdict(set)
    for battle_id, warband_id in places.order_by().values_list("battle_id", "warband_id").distinct():
        battles[battle_id].add(warband_id)
    games: Counter[int] = Counter()
    met: Counter[frozenset[int]] = Counter()
    for warbands in battles.values():
        games.update(warbands)
        met.update(frozenset(pair) for pair in combinations(sorted(warbands), 2))
    return games, met


def _state(participant_status: str, fighting: bool) -> str:
    if fighting:
        return FIGHTING
    if participant_status == BattleParticipant.STATUS_FINISHED_BATTLE:
        return POST
    return INVITED if participant_status == BattleParticipant.STATUS_INVITED else PREBATTLE


def player_states(campaign_id: int, user_ids: list[int]) -> dict[int, tuple[str, str]]:
    """Each busy player's state and the battle it is about, the fight he is in first, else his latest (one query)."""
    rows = busy_participations(campaign_id, user_ids).order_by("-fighting", "-battle__created_at")
    states: dict[int, tuple[str, str]] = {}
    for user_id, status, fighting, number, battle_id in rows.values_list(
        "user_id", "status", "fighting", "battle__number", "battle_id"
    ):
        where = f"Battle {number}" if number else f"battle #{battle_id}"
        states.setdefault(user_id, (_state(status, fighting), where))
    return states


def pairings_for(campaign_id: int, viewer_id: int) -> dict:
    """The pairings view's answer for this reader (six queries)."""
    warbands = active_warbands(campaign_id)
    ids = [warband.id for warband in warbands]
    units = load_warband_units(ids)
    games, met = games_together(campaign_id, ids)
    states = player_states(campaign_id, [warband.user_id for warband in warbands])
    sides = [
        Side(
            warband_id=warband.id,
            user_id=warband.user_id,
            player=display_name(warband.user),
            warband=warband.name,
            type_name=warband.warband_type.name if warband.warband_type else "",
            rating=int(units[warband.id].rating),
            games=games[warband.id],
            state=states.get(warband.user_id, (READY, ""))[0],
            battle=states.get(warband.user_id, (READY, ""))[1],
        )
        for warband in warbands
    ]
    return pairings_payload(sides, met, viewer_id)
