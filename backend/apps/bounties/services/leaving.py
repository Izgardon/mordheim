"""A member leaving or removed from the campaign (`campaigns/services/removal.take_out`): his bounties are withdrawn,
their waiting claims closed, and his own waiting claims on other bounties withdrawn (a bounty is open again when no
other claim waits). Nobody else may withdraw a bounty or accept a claim on it, so left open they could never close
(the permissions audit, 29 Dec 2026). Runs in the caller's transaction; every member hears `bounty.changed` and each
claimant how his claim ended, after commit."""

from django.utils import timezone

from apps.realtime.services import send_bounty_changed

from ..models import LIVE, OPEN, PENDING, WITHDRAWN, Bounty, BountyClaim
from ..payloads import bounty_payload
from ..selectors import bounty_claims
from . import notices
from .posting import close_waiting_claims


def close_for_leaver(campaign_id: int, user_id: int) -> None:
    now = timezone.now()
    touched: dict[int, Bounty] = {}
    answered: list[BountyClaim] = []
    posted = Bounty.objects.select_for_update().filter(
        campaign_id=campaign_id, posted_by_user_id=user_id, status__in=LIVE
    )
    for bounty in posted:
        answered += close_waiting_claims(bounty)
        bounty.status, bounty.closed_at = WITHDRAWN, now
        bounty.save(update_fields=["status", "closed_at", "updated_at"])
        touched[bounty.id] = bounty
    his_claims = BountyClaim.objects.select_for_update().filter(
        bounty__campaign_id=campaign_id, claimant_user_id=user_id, status=PENDING
    )
    withdrawn = list(his_claims.select_related("bounty"))
    for claim in withdrawn:
        claim.status, claim.answered_at = WITHDRAWN, now
    BountyClaim.objects.bulk_update(withdrawn, ["status", "answered_at"])
    for claim in withdrawn:
        bounty = claim.bounty
        if bounty.is_live and not BountyClaim.objects.filter(bounty=bounty, status=PENDING).exists():
            bounty.status = OPEN
            bounty.save(update_fields=["status", "updated_at"])
        touched.setdefault(bounty.id, bounty)
        notices.claim_withdrawn(bounty, claim)
    _announce(list(touched.values()), answered)


def _announce(bounties: list[Bounty], answered: list[BountyClaim]) -> None:
    """Each event is queued for after commit (`realtime._trigger`)."""
    payloads = {}
    for bounty in bounties:
        payloads[bounty.id] = bounty_payload(bounty, bounty_claims(bounty))
        send_bounty_changed(bounty.campaign_id, payloads[bounty.id], None)
    for claim in answered:
        notices.claims_answered([claim], payloads[claim.bounty_id])
