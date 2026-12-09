from rest_framework.request import Request
from rest_framework.response import Response

from apps.warbands.services.sheet import sheet_health, warband_sheet

from .base import WarbandScopedView


class WarbandSheetView(WarbandScopedView):
    """GET the whole warband sheet in one request (PERF-24); viewable by campaign members, like the warband."""

    def get(self, request: Request, warband_id: int) -> Response:
        return Response(warband_sheet(self.warband, self.capabilities()))


class WarbandHealthView(WarbandScopedView):
    """GET the sheet's health check lines on their own, read again after a roster write: an editor's, [] for anyone
    else; viewable by campaign members, like the sheet."""

    def get(self, request: Request, warband_id: int) -> Response:
        return Response({"health": sheet_health(self.warband, self.capabilities())})
