"""Your unfinished battle, with a way back to it (decision 1, BATL-NEW-01).

A battle is unfinished for a player while it is open (inviting to postbattle, normal flow) and he still has
something to do in it: answer the invitation, get ready, fight, or finish his postbattle (also the busy rule the
Start dialog warns with, services/setup.py). `viewer` says so for the reader of a battle, with the page where he
carries on; with decision 4 that follows his own status, as his postbattle opens when he finishes his battle while
others fight, and stays open after the battle ended (William, 29 Nov 2026: "a player shouldnt have to wait on another
player to do their aftermath"). The battle's `last_activity_at` is its idle time.
"""

from django.db.models import Q

from ..models import Battle, BattleParticipant

# In a battle for real (William, 3 Nov 2026): a normal battle under way that the player is still fighting. He can't
# be invited to another battle or start one until he finishes his fight (services/one_battle.py); his pre-battles and
# post-games only warn (decision 1). A BattleParticipant filter.
FIGHTING = Q(
    battle__flow_type=Battle.FLOW_TYPE_NORMAL,
    battle__status=Battle.STATUS_ACTIVE,
    status=BattleParticipant.STATUS_IN_BATTLE,
)

BUSY_BATTLE_STATUSES = (
    Battle.STATUS_INVITING,
    Battle.STATUS_PREBATTLE,
    Battle.STATUS_ACTIVE,
    Battle.STATUS_POSTBATTLE,
)
BUSY_PARTICIPANT_STATUSES = (
    BattleParticipant.STATUS_INVITED,
    BattleParticipant.STATUS_ACCEPTED,
    BattleParticipant.STATUS_JOINED_PREBATTLE,
    BattleParticipant.STATUS_READY,
    BattleParticipant.STATUS_IN_BATTLE,
    BattleParticipant.STATUS_FINISHED_BATTLE,
)
DONE_FIGHTING = (BattleParticipant.STATUS_FINISHED_BATTLE, BattleParticipant.STATUS_CONFIRMED_POSTBATTLE)
# A BattleParticipant filter: his places in open battles, not ended or cancelled, that he is still in (invited and not
# answered, in its pre-battle, fighting, or in his post-game before it ends). He starts no battle while he has one
# (William, 2 Dec 2026: services/one_battle.py); his post-game after the battle ended doesn't count.
OPEN = Q(
    battle__flow_type=Battle.FLOW_TYPE_NORMAL,
    battle__status__in=BUSY_BATTLE_STATUSES,
    status__in=BUSY_PARTICIPANT_STATUSES,
)
# A BattleParticipant filter: his places in unfinished battles, an aftermath still open after its battle ended too.
UNFINISHED = OPEN | Q(
    battle__flow_type=Battle.FLOW_TYPE_NORMAL,
    battle__status=Battle.STATUS_ENDED,
    status=BattleParticipant.STATUS_FINISHED_BATTLE,
)


def page_for(battle: Battle, participant: BattleParticipant) -> str | None:
    """The battle page where the participant carries on (`prebattle` shows an invitation too), or None once the
    battle is over for him (or it is a reported result, answered on the overview)."""
    if battle.flow_type != Battle.FLOW_TYPE_NORMAL or participant.status in BattleParticipant.LEFT_STATUSES:
        return None
    if battle.status in (Battle.STATUS_INVITING, Battle.STATUS_PREBATTLE):
        return "prebattle"
    if battle.status == Battle.STATUS_ACTIVE:
        return "postbattle" if participant.status in DONE_FIGHTING else "active"
    if battle.status == Battle.STATUS_POSTBATTLE:
        return "postbattle"
    in_aftermath = (
        battle.status == Battle.STATUS_ENDED and participant.status == BattleParticipant.STATUS_FINISHED_BATTLE
    )
    return "postbattle" if in_aftermath else None


def is_unfinished(battle: Battle, participant: BattleParticipant) -> bool:
    """`UNFINISHED` for a loaded battle and participant."""
    if battle.flow_type != Battle.FLOW_TYPE_NORMAL:
        return False
    if battle.status == Battle.STATUS_ENDED:
        return participant.status == BattleParticipant.STATUS_FINISHED_BATTLE
    return battle.status in BUSY_BATTLE_STATUSES and participant.status in BUSY_PARTICIPANT_STATUSES


def viewer(battle: Battle, participant: BattleParticipant | None) -> dict:
    """The reader's place in the battle: his status, whether it is unfinished for him and the page to open."""
    if participant is None:
        return {"participant_status": None, "unfinished": False, "page": None}
    return {
        "participant_status": participant.status,
        "unfinished": is_unfinished(battle, participant),
        "page": page_for(battle, participant),
    }


def viewer_in(battle: Battle, user_id: int, after_battle_id: int | None = None) -> dict:
    """`viewer` for a battle loaded with its participants (no query), and `after_battle`: it is the battle his
    finished post-game's After the battle section shows (`last_started`)."""
    mine = next((entry for entry in battle.participants.all() if entry.user_id == user_id), None)
    done = mine is not None and mine.status == BattleParticipant.STATUS_CONFIRMED_POSTBATTLE
    return {**viewer(battle, mine), "after_battle": done and battle.id == after_battle_id}


def last_started(user_id: int, campaign_id: int) -> int | None:
    """The user's last battle in the campaign to start (one query): once his post-game of it is done, the warband
    page keeps its After the battle section (camp and the exploration result) until his next battle starts (William,
    29 Nov 2026: "make sure ... step 3 is visible as well as that has the exploration result that they might need to
    refer back to")."""
    places = BattleParticipant.objects.filter(
        user_id=user_id, battle__campaign_id=campaign_id, battle__flow_type=Battle.FLOW_TYPE_NORMAL
    )
    started = places.filter(battle__started_at__isnull=False).exclude(battle__status=Battle.STATUS_CANCELED)
    started = started.exclude(status__in=BattleParticipant.LEFT_STATUSES)
    return started.order_by("-battle__started_at", "-battle_id").values_list("battle_id", flat=True).first()


def open_for(user_id: int, after_battle_id: int | None) -> Q:
    """A Battle filter: still open, ended with the user's aftermath still open, or the battle his After the battle
    section shows (the open battles list)."""
    in_aftermath = BattleParticipant.objects.filter(user_id=user_id, status=BattleParticipant.STATUS_FINISHED_BATTLE)
    return (
        ~Q(status__in=(Battle.STATUS_ENDED, Battle.STATUS_CANCELED))
        | Q(status=Battle.STATUS_ENDED, id__in=in_aftermath.values("battle_id"))
        | Q(id=after_battle_id)
    )
