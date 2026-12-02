"""Phone notifications (Web Push): what this deploy offers, a device turning them on or off, the kinds a player
wants, and a test push to his own devices. Every write answers 503 `push_off` while push isn't configured."""

from django.conf import settings
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.throttling import PUSH_WRITE_THROTTLE_CLASSES, MethodScopedThrottleMixin

from .config import push_configured
from .serializers import EndpointSerializer, KindsSerializer, SubscriptionSerializer
from .services import sending, subscriptions
from .services.subscriptions import Refused

PUSH_OFF = {"detail": "Notifications aren't set up on this server.", "code": "push_off", "fields": {}}
NO_DEVICES = "Turn on notifications on this device first."


def _refusal(refused: Refused) -> Response:
    return Response({"detail": refused.detail, "code": refused.code, "fields": {}}, status=status.HTTP_400_BAD_REQUEST)


def _settings(request) -> dict:
    if not push_configured():
        return {"enabled": False, "public_key": None, "kinds": []}
    return {"enabled": True, "public_key": settings.VAPID_PUBLIC_KEY, "kinds": subscriptions.preferences(request.user)}


class PushView(MethodScopedThrottleMixin, APIView):
    """`GET push/`: `{enabled, public_key, kinds: [{kind, label, on}]}` (off: enabled false, nothing else).
    `PATCH {kinds: {kind: bool}}` turns kinds on or off, answering the same."""

    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = PUSH_WRITE_THROTTLE_CLASSES
    throttled_methods = frozenset({"PATCH"})

    def get(self, request):
        return Response(_settings(request))

    def patch(self, request):
        if not push_configured():
            return Response(PUSH_OFF, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        serializer = KindsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            subscriptions.set_kinds(request.user, serializer.validated_data["kinds"])
        except Refused as refused:
            return _refusal(refused)
        return Response(_settings(request))


class PushSubscriptionView(MethodScopedThrottleMixin, APIView):
    """`POST push/subscriptions/` with the browser's subscription: this device gets the caller's pushes (201)."""

    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = PUSH_WRITE_THROTTLE_CLASSES

    def post(self, request):
        if not push_configured():
            return Response(PUSH_OFF, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        serializer = SubscriptionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            subscriptions.subscribe(request.user, serializer.validated_data, request.headers.get("User-Agent", ""))
        except Refused as refused:
            return _refusal(refused)
        return Response({"ok": True}, status=status.HTTP_201_CREATED)


class PushUnsubscribeView(MethodScopedThrottleMixin, APIView):
    """`POST push/subscriptions/remove/ {endpoint}`: this device stops getting the caller's pushes (204)."""

    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = PUSH_WRITE_THROTTLE_CLASSES

    def post(self, request):
        serializer = EndpointSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        subscriptions.unsubscribe(request.user, serializer.validated_data["endpoint"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class PushTestView(MethodScopedThrottleMixin, APIView):
    """`POST push/test/`: one push to each of the caller's devices, `{sent: n}`; 400 `no_devices` with none."""

    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = PUSH_WRITE_THROTTLE_CLASSES

    def post(self, request):
        if not push_configured():
            return Response(PUSH_OFF, status=status.HTTP_503_SERVICE_UNAVAILABLE)
        sent = sending.send_test(request.user)
        if not sent:
            body = {"detail": NO_DEVICES, "code": "no_devices", "fields": {}}
            return Response(body, status=status.HTTP_400_BAD_REQUEST)
        return Response({"sent": sent})
