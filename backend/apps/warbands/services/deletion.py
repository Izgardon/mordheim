"""Deleting a warband (William, 1 Jan 2027: "kept but hidden for history"): a soft delete, never a row removed.

The warband leaves every list and page (`Warband.objects` reads live ones), while its battles, the kills it scored
and took, its bounties and its log keep naming it through their foreign keys. A campaign warband also lets go of what
it holds (its encampments and map districts, held by nobody now), and its player's open trades and bounties close as
they do when he leaves the campaign, since he has no warband left to settle them with. The view refuses one still in
a battle (`one_battle.in_open_battle`)."""

from django.db import transaction
from django.utils import timezone

from apps.realtime.services import send_encampments_changed, send_map_changed

from ..models import Warband


def delete_warband(warband: Warband) -> None:
    from apps.bounties.services.leaving import close_for_leaver
    from apps.campaigns.models import CampaignEncampment, CampaignMapDistrict
    from apps.campaigns.services.removal import close_trades

    with transaction.atomic():
        Warband.all_objects.filter(pk=warband.pk).update(deleted_at=timezone.now())
        if warband.in_workshop:
            return
        camps = CampaignEncampment.objects.filter(holder_id=warband.pk).update(holder=None)
        districts = CampaignMapDistrict.objects.filter(holder_id=warband.pk).update(holder=None)
        close_trades(warband.campaign_id, warband.user)
        close_for_leaver(warband.campaign_id, warband.user_id)
    if camps:
        send_encampments_changed(warband.campaign_id)
    if districts:
        send_map_changed(warband.campaign_id)
