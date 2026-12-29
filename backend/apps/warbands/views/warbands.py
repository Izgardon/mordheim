from typing import Any

from django.db import transaction
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.battles.services.one_battle import in_open_battle
from apps.campaigns.models import CAMPAIGN
from apps.campaigns.permissions import get_writable_membership, parse_campaign_id
from apps.warband_templates.services.raising import raise_warband, settle_variant
from apps.warband_templates.services.rule_swap import RuleSwap, swap_rules
from apps.warbands.access import check_backstory_change
from apps.warbands.models import Warband
from apps.warbands.serializers import (
    WarbandCreateSerializer,
    WarbandRuleSerializer,
    WarbandSerializer,
    WarbandSummarySerializer,
    WarbandUpdateSerializer,
)
from apps.warbands.services.plot_rules import check_plot, sync_plot_rules
from apps.warbands.services.types import load_types, picked_types

from .base import WarbandScopedView


class WarbandListCreateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        campaign_id = parse_campaign_id(request.query_params.get("campaign_id"))  # garbage is a 400 (BUG-152)
        warbands = Warband.objects.filter(user=request.user).select_related("campaign", "campaign__settings")

        if campaign_id is not None:  # a workshop's too, but those deleted
            warbands = warbands.filter(
                campaign_id=campaign_id, campaign__deleted_at__isnull=True, deleted_at__isnull=True
            )
        else:  # his campaigns' warbands: a workshop's are listed by apps/workshop
            warbands = warbands.filter(campaign__kind=CAMPAIGN)

        rows = list(warbands.order_by("created_at"))
        load_types(rows)  # their types, for all of them in one query
        return Response(WarbandSerializer(rows, many=True).data)

    def post(self, request):
        serializer = WarbandCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        campaign_id = serializer.validated_data.get("campaign_id")

        if not get_writable_membership(request.user, campaign_id):
            return Response({"detail": "Not found"}, status=404)

        if Warband.objects.filter(campaign_id=campaign_id, user=request.user).exists():
            return Response({"detail": "Warband already exists"}, status=400)

        counts_as = picked_types(campaign_id, serializer.validated_data) or []  # 400 for a type it may not pick
        check_plot(campaign_id, serializer.validated_data)  # 400 for a plot the campaign doesn't play with
        serializer.validated_data.pop("campaign_id", None)
        warband = raise_warband(campaign_id, request.user, serializer.validated_data, counts_as)
        return Response(WarbandSerializer(warband).data, status=status.HTTP_201_CREATED)


def rules_changed(swap: RuleSwap | None) -> dict[str, Any] | None:
    """What a change of variant or type did to the warband's rules (null: it changed neither): the server's words,
    the counts, the edited rules kept, and its rules as they now stand, for the sheet's pills."""
    if swap is None:
        return None
    return {
        "words": swap.words(),
        "added": len(swap.added),
        "removed": swap.removed,
        "kept": swap.kept,
        "rules": WarbandRuleSerializer(swap.rules, many=True).data,
    }


class WarbandDetailView(WarbandScopedView):
    rules = {**WarbandScopedView.rules, "DELETE": "delete"}  # only the warband's owner may delete it

    def get(self, request: Request, warband_id: int) -> Response:
        return Response(WarbandSerializer(self.warband).data)

    def patch(self, request: Request, warband_id: int) -> Response:
        serializer = WarbandUpdateSerializer(self.warband, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        counts_as = picked_types(self.warband.campaign_id, serializer.validated_data)  # a new type, what it counts as
        settle_variant(self.warband, serializer.validated_data)  # the variant follows a new type (templates plan)
        check_plot(self.warband.campaign_id, serializer.validated_data)
        check_backstory_change(request.user, self.warband, self.membership, serializer.validated_data)
        plotted = {"plot_id", "campaign_points"} & set(serializer.validated_data)
        was = (self.warband.warband_type_id, self.warband.template_variant, self.warband.template_id)
        with transaction.atomic():
            serializer.save()
            if counts_as is not None:
                self.warband.counts_as.set(counts_as)
            if plotted:  # a new plot, or a new total: its plot rules are written again (apps/plots)
                sync_plot_rules(self.warband)
            # a new variant or type swaps the rules it was given for the new ones' (William, 25 Nov 2026)
            swapped = swap_rules(self.warband, *was)
        return Response({**WarbandSerializer(self.warband).data, "rules_changed": rules_changed(swapped)})

    def delete(self, request: Request, warband_id: int) -> Response:
        busy = in_open_battle(self.warband)
        if busy is not None:  # its side would vanish from a battle still being played (the permissions audit)
            return Response({"detail": busy, "code": "warband_in_battle"}, status=status.HTTP_400_BAD_REQUEST)
        if self.warband.in_workshop:  # soft deleted (apps/workshop): its code stops working, copies made stay
            Warband.objects.filter(pk=self.warband.pk).update(deleted_at=timezone.now())
        else:
            self.warband.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class WarbandSummaryView(WarbandScopedView):
    def get(self, request: Request, warband_id: int) -> Response:
        return Response(WarbandSummarySerializer(self.warband).data)
