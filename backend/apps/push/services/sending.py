"""Who a push goes to, read in the request; the sending itself is dispatched after commit, in the background
(apps.core.dispatch, as Pusher and Resend are), so no response waits on a push service.

`notify` is called by the one place a bell notification is made (apps.notifications.utils.create_notification), and
by prebattle opening for `battle_ready`. With push off it returns before any query; on, it costs one query for every
recipient together: their subscriptions, less the players who turned the kind off, with the campaign's name.
"""

from collections.abc import Iterable, Mapping, Sequence
from typing import Any

from django.db.models import Subquery

from apps.campaigns.models import Campaign
from apps.core.dispatch import dispatch_after_commit

from ..config import push_configured
from ..kinds import KINDS, TEST_MESSAGE, Message, message
from ..models import PushSubscription
from .delivery import Target, deliver


def notify(user_ids: Iterable[int], kind: str, payload: dict[str, Any], campaign_id: int, reference: str) -> int:
    """Push the kind's message to every device of these players who haven't turned it off; how many devices."""
    if not push_configured() or kind not in KINDS:
        return 0
    ids = list(user_ids)
    if not ids:
        return 0
    campaign_name = Campaign.objects.filter(id=campaign_id).values("name")[:1]
    rows = list(
        PushSubscription.objects.filter(user_id__in=ids, user__is_active=True)
        .exclude(user__push_preferences__kinds_off__contains=[kind])
        .annotate(campaign_name=Subquery(campaign_name))
        .values("id", "endpoint", "p256dh", "auth", "campaign_name")
    )
    if not rows:
        return 0
    return _send(rows, message(kind, payload, rows[0]["campaign_name"] or "", reference))


def send_test(user: Any) -> int:
    """One push to each of the player's own devices, whatever kinds he turned off; how many devices."""
    if not push_configured():
        return 0
    rows = list(PushSubscription.objects.filter(user=user).values("id", "endpoint", "p256dh", "auth"))
    return _send(rows, TEST_MESSAGE) if rows else 0


def _send(rows: Sequence[Mapping[str, Any]], text: Message) -> int:
    targets = [Target(row["id"], row["endpoint"], row["p256dh"], row["auth"]) for row in rows]
    dispatch_after_commit(deliver, targets, text.as_data())
    return len(targets)
