"""Sending pushes, on the dispatch thread (apps.core.dispatch): one encrypted, VAPID-signed POST per device to its
push service, with a short timeout.

Unlike a Pusher or Resend call, it writes afterwards: a device whose push service answers 404 or 410 no longer
exists and its row is deleted, and a delivered one is stamped `last_used_at`. Those two writes run on this thread's
own connection, closed when they are done (in a test run the dispatch is inline, on the test's connection, which
stays open).
"""

import json
import logging
from dataclasses import dataclass
from typing import Any

import requests
from django.conf import settings
from django.db import connections
from django.utils import timezone
from py_vapid import Vapid  # type: ignore[import-untyped]
from pywebpush import WebPushException, webpush  # type: ignore[import-untyped]

from ..models import PushSubscription

logger = logging.getLogger(__name__)

GONE = (404, 410)
TTL_SECONDS = 24 * 60 * 60  # a push not delivered within a day (a phone off) is dropped


@dataclass(frozen=True)
class Target:
    id: int
    endpoint: str
    p256dh: str
    auth: str


def _post(target: Target, data: str, vapid: Any) -> int | None:
    """The push service's refusal status, or None once delivered."""
    info = {"endpoint": target.endpoint, "keys": {"p256dh": target.p256dh, "auth": target.auth}}
    try:
        webpush(
            info,
            data,
            vapid_private_key=vapid,
            vapid_claims={"sub": settings.VAPID_SUBJECT},  # a fresh dict: webpush adds this endpoint's aud
            timeout=settings.PUSH_TIMEOUT_SECONDS,
            ttl=TTL_SECONDS,
        )
    except WebPushException as error:
        status = getattr(error.response, "status_code", None) or 0
        logger.warning("Push to subscription %s refused: %s", target.id, status)
        return status
    except requests.RequestException as error:
        logger.warning("Push to subscription %s failed: %s", target.id, type(error).__name__)
        return 0
    return None


def deliver(targets: list[Target], data: dict[str, str]) -> None:
    vapid = Vapid.from_string(private_key=settings.VAPID_PRIVATE_KEY)
    body = json.dumps(data)
    gone: list[int] = []
    delivered: list[int] = []
    for target in targets:
        status = _post(target, body, vapid)
        if status is None:
            delivered.append(target.id)
        elif status in GONE:
            gone.append(target.id)
    _record(gone, delivered)


def _record(gone: list[int], delivered: list[int]) -> None:
    try:
        if gone:
            PushSubscription.objects.filter(id__in=gone).delete()
        if delivered:
            PushSubscription.objects.filter(id__in=delivered).update(last_used_at=timezone.now())
    finally:
        if not settings.EXTERNAL_DISPATCH_SYNC:
            connections.close_all()
