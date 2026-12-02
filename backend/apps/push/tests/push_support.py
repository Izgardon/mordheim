"""A push-configured test: real VAPID keys (made once per run, kept nowhere), `webpush` mocked, and devices."""

import json
from typing import Any
from unittest import mock

from django.test import override_settings

from apps.push.management.commands.vapid_keys import new_key_pair
from apps.push.models import PushSubscription

PUBLIC_KEY, PRIVATE_KEY = new_key_pair()
PUSH_ON = override_settings(VAPID_PUBLIC_KEY=PUBLIC_KEY, VAPID_PRIVATE_KEY=PRIVATE_KEY, VAPID_SUBJECT="mailto:t@x.test")
FCM = "https://fcm.googleapis.com/fcm/send/"
# what a browser's subscription keys look like (base64url)
P256DH = "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM"
AUTH = "tBHItJI5svbpez7KI4CCXg"


def add_device(user: Any, name: str = "phone") -> PushSubscription:
    return PushSubscription.objects.create(user=user, endpoint=f"{FCM}{user.pk}-{name}", p256dh=P256DH, auth=AUTH)


class PushMixin:
    """Push on and `webpush` mocked for the test; `pushed()` is what reached each endpoint."""

    webpush: mock.MagicMock

    def start_push(self) -> None:
        PUSH_ON.enable()
        self.addCleanup(PUSH_ON.disable)  # type: ignore[attr-defined]
        patcher = mock.patch("apps.push.services.delivery.webpush")
        self.webpush = patcher.start()
        self.addCleanup(patcher.stop)  # type: ignore[attr-defined]

    def pushed(self) -> list[tuple[str, dict[str, Any]]]:
        return [(call.args[0]["endpoint"], json.loads(call.args[1])) for call in self.webpush.call_args_list]
