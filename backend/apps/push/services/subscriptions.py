"""A device turning notifications on or off, and the kinds a player wants.

A subscription is upserted by its endpoint: the same browser signing in as someone else moves it to him. Only an
endpoint at a known push service is taken, because the server posts to it: anything else would let a player make
the server call any address he likes.
"""

import re
from typing import Any
from urllib.parse import urlsplit

from django.db import transaction

from ..kinds import KINDS
from ..models import PushPreferences, PushSubscription

# The browsers' push services: Chrome, Edge, Opera, Samsung (FCM), Firefox (Mozilla), Safari (Apple) and the
# Windows push service Edge uses on Windows
PUSH_SERVICE_HOSTS = ("fcm.googleapis.com", "push.services.mozilla.com", "push.apple.com", "notify.windows.com")

_KEY = re.compile(r"\A[A-Za-z0-9_-]+={0,2}\Z")

# A user agent's marks, first match wins (Edge and Opera also say Chrome; Chrome also says Safari)
_PLATFORMS: tuple[tuple[str, str], ...] = (
    ("iPhone", "iPhone"),
    ("iPad", "iPad"),
    ("Android", "Android"),
    ("Windows", "Windows"),
    ("Macintosh", "Mac"),
    ("CrOS", "ChromeOS"),
    ("Linux", "Linux"),
)
_BROWSERS: tuple[tuple[str, str], ...] = (
    ("Edg/", "Edge"),
    ("OPR/", "Opera"),
    ("SamsungBrowser", "Samsung Internet"),
    ("Firefox", "Firefox"),
    ("FxiOS", "Firefox"),
    ("CriOS", "Chrome"),
    ("Chrome", "Chrome"),
    ("Safari", "Safari"),
)


class Refused(Exception):
    def __init__(self, detail: str, code: str) -> None:
        super().__init__(detail)
        self.detail = detail
        self.code = code


def _known_service(endpoint: str) -> bool:
    parts = urlsplit(endpoint)
    host = (parts.hostname or "").lower()
    try:
        port = parts.port
    except ValueError:
        return False
    if parts.scheme != "https" or port not in (None, 443) or parts.username or parts.password:
        return False
    return any(host == known or host.endswith(f".{known}") for known in PUSH_SERVICE_HOSTS)


def device_label(user_agent: str) -> str:
    """'Chrome on Android', 'Safari on iPhone': what the device is, for support."""
    platform = next((name for mark, name in _PLATFORMS if mark in user_agent), "another device")
    browser = next((name for mark, name in _BROWSERS if mark in user_agent), "a browser")
    return f"{browser} on {platform}"[:60]


def subscribe(user: Any, data: dict[str, Any], user_agent: str) -> PushSubscription:
    endpoint = data["endpoint"]
    if not _known_service(endpoint):
        raise Refused("That isn't a browser's push service.", "push_unknown_service")
    keys = data["keys"]
    if not (_KEY.match(keys["p256dh"]) and _KEY.match(keys["auth"])):
        raise Refused("That subscription's keys aren't readable.", "push_bad_keys")
    subscription, _ = PushSubscription.objects.update_or_create(
        endpoint=endpoint,
        defaults={"user": user, "p256dh": keys["p256dh"], "auth": keys["auth"], "label": device_label(user_agent)},
    )
    return subscription


def unsubscribe(user: Any, endpoint: str) -> None:
    PushSubscription.objects.filter(user=user, endpoint=endpoint).delete()


def kinds_off(user: Any) -> list[str]:
    row = PushPreferences.objects.filter(user=user).values_list("kinds_off", flat=True).first()
    return [kind for kind in row or [] if kind in KINDS]


def preferences(user: Any) -> list[dict[str, Any]]:
    """Each kind in Account's order with its switch."""
    off = set(kinds_off(user))
    return [{"kind": kind.key, "label": kind.label, "on": kind.key not in off} for kind in KINDS.values()]


def set_kinds(user: Any, changes: dict[str, bool]) -> None:
    """Turn the kinds named on or off; a kind we don't send is refused."""
    unknown = sorted(set(changes) - set(KINDS))
    if unknown:
        raise Refused(f"No notifications of the kind {unknown[0]}.", "push_unknown_kind")
    with transaction.atomic():
        row, _ = PushPreferences.objects.select_for_update().get_or_create(user=user)
        off = {kind for kind in row.kinds_off if kind in KINDS}
        off |= {kind for kind, on in changes.items() if not on}
        off -= {kind for kind, on in changes.items() if on}
        row.kinds_off = [kind for kind in KINDS if kind in off]
        row.save(update_fields=["kinds_off"])
