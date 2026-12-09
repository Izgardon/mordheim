"""The public pages' reads of a workshop's shared warbands and lists (services/public.py): anyone with the link, signed
in or not, by its code. No token is read, so a stale one never answers 401 (which signs the page's reader out), and
each address is limited to its own budget of reads."""

from typing import Any

from rest_framework import permissions
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.throttling import PUBLIC_SHARE_THROTTLE_CLASSES

from .services.public import public_list, public_warband


class PublicShareView(APIView):
    authentication_classes: list[Any] = []
    permission_classes = [permissions.AllowAny]
    throttle_classes = PUBLIC_SHARE_THROTTLE_CLASSES


class PublicWarbandView(PublicShareView):
    """GET: a shared warband, by its code."""

    def get(self, request: Request, code: str) -> Response:
        return Response(public_warband(code))


class PublicListView(PublicShareView):
    """GET: a shared warband list, by its code."""

    def get(self, request: Request, code: str) -> Response:
        return Response(public_list(code))
