"""Whether this deploy sends pushes: only with VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT all set
(production refuses to start half-configured: config/settings.py). Off, nothing is offered: `GET push/` says so and
Account shows no Notifications section."""

from django.conf import settings


def push_configured() -> bool:
    return bool(settings.VAPID_PUBLIC_KEY and settings.VAPID_PRIVATE_KEY and settings.VAPID_SUBJECT)
