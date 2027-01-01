"""The campaign map (William, 30 Nov 2026): every member reads it while the map is on; `manage_map` edits its
picture, districts and roads; a warband's player (or a manager) takes a district, and its holder's player (or a
manager) gives it up. Every write tells the campaign's other members (`map.changed`), and a change of holder the
pages of the warbands it touched (`warband.changed`)."""

from typing import Any

from django.http import HttpResponse
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.parsers import BaseParser
from rest_framework.response import Response

from apps.realtime.services import send_map_changed, send_warband_changed, sender_socket_id
from apps.warbands.models import Warband

from ..models import MAX_MAP_IMAGE_BYTES, CampaignMapConnection, CampaignMapDistrict
from ..serializers.maps import (
    DistrictTakeSerializer,
    MapConnectionSerializer,
    MapConnectSerializer,
    MapDistrictSerializer,
    MapDistrictWriteSerializer,
    MapWriteSerializer,
    map_payload,
)
from ..services import district_holding, encampments, map_image, maps
from ..services.map_layout import reset_map
from .base import CampaignScopedView

FLAG = "enable_map"
WRITE = "manage_map"
IMAGE_CACHE = "private, max-age=31536000, immutable"  # its URL carries its hash, so a new picture is a new URL


class ImageParser(BaseParser):
    """A picture sent as the request's body (`Content-Type: image/webp`), read up to one byte past the limit."""

    media_type = "image/*"

    def parse(self, stream: Any, media_type: str | None = None, parser_context: Any = None) -> dict[str, bytes]:
        return {"image": stream.read(MAX_MAP_IMAGE_BYTES + 1) if stream is not None else b""}


class MapView(CampaignScopedView):
    feature_flag = FLAG

    def context(self) -> dict:
        """What each district's capabilities read: the reader's access, and the warbands he may take one for."""
        manages = self.access.has(WRITE) or self.access.has("manage_warbands")
        mine = encampments.takers(self.access.campaign_id, self.access.user_id, manages)
        return {"access": self.access, "takers": mine, "taker_ids": {warband.pk for warband in mine}}

    def announce(self, warband_ids: list[int] | None = None) -> None:
        """After commit: the other members' maps read again, and the touched warbands' pages their sheets."""
        socket = sender_socket_id(self.request)
        send_map_changed(self.access.campaign_id, socket)
        for warband_id in warband_ids or []:
            send_warband_changed(self.access.campaign_id, warband_id, socket)

    def district(self, district_id: int) -> CampaignMapDistrict:
        found = maps.district_of(self.access.campaign_id, district_id)
        if found is None:
            raise NotFound("Not found")
        return found

    def district_answer(self, district_id: int) -> dict:
        return dict(MapDistrictSerializer(self.district(district_id), context=self.context()).data)


class CampaignMapView(MapView):
    """GET: the map whole: its picture, its own rules, districts, roads and the warbands the reader may take one for.
    PATCH: the picture behind it (`background`)."""

    rules = {"GET": "view", "PATCH": WRITE}

    def get(self, request, campaign_id):
        found, rules = maps.read_map(self.access.campaign)
        context = self.context()
        districts = maps.listed_districts(campaign_id)
        return Response(
            {
                "map": map_payload(found),
                "rules": rules,
                "districts": MapDistrictSerializer(districts, many=True, context=context).data,
                "connections": MapConnectionSerializer(maps.listed_connections(campaign_id), many=True).data,
                "takers": [
                    {"id": warband.pk, "name": warband.name, "mine": warband.user_id == self.access.user_id}
                    for warband in context["takers"]
                ],
            }
        )

    def patch(self, request, campaign_id):
        body = MapWriteSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        found = maps.set_background(maps.map_of(self.access.campaign), body.validated_data["background"])
        self.announce()
        return Response(map_payload(found))


class MapResetView(MapView):
    """POST: back to the default layout: every district comes off (nobody holds them now) and the layout's come in,
    with its map rules for whoever may write the campaign's rules (staff); a `manage_map` holder keeps the rules."""

    rules = {"POST": WRITE}

    def post(self, request, campaign_id):
        held = list(maps.listed_districts(campaign_id).exclude(holder=None).values_list("holder_id", flat=True))
        maps.map_of(self.access.campaign)
        reset_map(campaign_id, request.user, rules=self.access.is_staff)
        self.announce(sorted(set(held)))
        return Response(status=status.HTTP_204_NO_CONTENT)


class MapImageView(MapView):
    """GET: the uploaded picture (304 when the reader has it). PUT (the image as the body, `?width=&height=`): it is
    the map's picture now. DELETE: it goes, and the app's art is back."""

    rules = {"GET": "view", "PUT": WRITE, "DELETE": WRITE}
    parser_classes = [ImageParser]

    def get(self, request, campaign_id):
        found = maps.map_of(self.access.campaign)
        etag = f'"{found.image_hash}"'
        if not found.image_hash:
            raise NotFound("Not found")
        if request.headers.get("If-None-Match") == etag:
            answer = HttpResponse(status=status.HTTP_304_NOT_MODIFIED)
        else:
            data = map_image.image_bytes(found)
            if data is None:
                raise NotFound("Not found")
            answer = HttpResponse(data, content_type=found.image_type)
        answer["ETag"], answer["Cache-Control"] = etag, IMAGE_CACHE
        return answer

    def put(self, request, campaign_id):
        data = request.data.get("image", b"") if isinstance(request.data, dict) else b""
        query = request.query_params
        found = maps.map_of(self.access.campaign)
        map_image.store_image(
            found, data, request.content_type or "", query.get("width"), query.get("height"), request.user
        )
        self.announce()
        return Response(map_payload(found))

    def delete(self, request, campaign_id):
        found = map_image.remove_image(maps.map_of(self.access.campaign))
        self.announce()
        return Response(map_payload(found))


class MapDistrictsView(MapView):
    """POST: a new district where it was placed, held by nobody."""

    rules = {"POST": WRITE}

    def post(self, request, campaign_id):
        body = MapDistrictWriteSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        made = maps.create_district(campaign_id, dict(body.validated_data))
        self.announce()
        return Response(self.district_answer(made.id), status=status.HTTP_201_CREATED)


class MapDistrictDetailView(MapView):
    """PATCH: the fields sent (a move sends x and y; never who holds it). DELETE: off the map, its roads with it."""

    rules = {"PATCH": WRITE, "DELETE": WRITE}

    def patch(self, request, campaign_id, district_id):
        found = self.district(district_id)
        body = MapDistrictWriteSerializer(data=request.data, partial=True)
        body.is_valid(raise_exception=True)
        maps.update_district(found, dict(body.validated_data))
        self.announce()
        return Response(self.district_answer(found.id))

    def delete(self, request, campaign_id, district_id):
        found = self.district(district_id)
        maps.remove_district(found, request.user)
        self.announce([found.holder_id] if found.holder_id else [])
        return Response(status=status.HTTP_204_NO_CONTENT)


class MapConnectionsView(MapView):
    """POST {a, b}: the road between two districts (201, or 200 with the road already there)."""

    rules = {"POST": WRITE}

    def post(self, request, campaign_id):
        body = MapConnectSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        road, made = maps.connect(campaign_id, body.validated_data["a"], body.validated_data["b"])
        if made:
            self.announce()
        answer = MapConnectionSerializer(road).data
        return Response(answer, status=status.HTTP_201_CREATED if made else status.HTTP_200_OK)


class MapConnectionDetailView(MapView):
    """DELETE: the road goes."""

    rules = {"DELETE": WRITE}

    def delete(self, request, campaign_id, connection_id):
        road: CampaignMapConnection | None = maps.connection_of(campaign_id, connection_id)
        if road is None:
            raise NotFound("Not found")
        maps.disconnect(road)
        self.announce()
        return Response(status=status.HTTP_204_NO_CONTENT)


class DistrictTakeView(MapView):
    """POST {warband_id}: the warband holds it now, whoever held it (warned). His own warband, or manage_map."""

    rules = {"POST": "view"}  # then take_district for the warband named

    def post(self, request, campaign_id, district_id):
        body = DistrictTakeSerializer(data=request.data)
        body.is_valid(raise_exception=True)
        found = self.district(district_id)
        warband = Warband.objects.filter(campaign_id=campaign_id, id=body.validated_data["warband_id"]).first()
        if warband is None:
            raise NotFound("Not found")
        self.check_rule("take_district", warband)
        change = district_holding.take(found, warband)
        self.announce(change.warband_ids)
        return Response({"district": self.district_answer(found.id), "warnings": change.warnings})


class DistrictGiveUpView(MapView):
    """POST: held by nobody. Its holder's player, or manage_map."""

    rules = {"POST": "view"}  # then give_up_district for the district

    def post(self, request, campaign_id, district_id):
        found = self.district(district_id)
        self.check_rule("give_up_district", found)
        change = district_holding.give_up(found)
        self.announce(change.warband_ids)
        return Response({"district": self.district_answer(found.id), "warnings": change.warnings})
