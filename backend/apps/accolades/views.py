"""GET accolades/: the registry (rules.py), each accolade's name, line, group, tier and icon in the server's words, for
every page that shows a unit's accolades. The same for everyone, so it is cached for a day."""

from django.utils.cache import patch_cache_control
from rest_framework import permissions
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from .rules import ACCOLADES

DAY = 60 * 60 * 24


class AccoladeListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request: Request) -> Response:
        response = Response([accolade.payload() for accolade in ACCOLADES])
        patch_cache_control(response, private=True, max_age=DAY)
        return response
