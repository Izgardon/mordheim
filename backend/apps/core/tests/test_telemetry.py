"""Error reporting to PostHog (config/telemetry.py): off unless POSTHOG_API_KEY is set, then wired into Django and
DRF, and never sending the player's email or address."""

import json
from types import SimpleNamespace
from typing import Any, cast
from unittest.mock import Mock

from django.http import HttpResponse
from django.test import RequestFactory, SimpleTestCase, override_settings
from posthog.integrations.django import PosthogContextMiddleware

from config.telemetry import strip_personal

from .test_settings_characterisation import LONG_KEY, NO_DOTENV, run

READ_WIRING = NO_DOTENV + (
    "import json\n"
    "import config.settings as s\n"
    "print(json.dumps({'middleware': 'posthog.integrations.django.PosthogContextMiddleware' in s.MIDDLEWARE,\n"
    "                  'handler': s.REST_FRAMEWORK.get('EXCEPTION_HANDLER'),\n"
    "                  'host': getattr(getattr(s, 'POSTHOG_MW_CLIENT', None), 'host', None)}))\n"
)


def wiring(**env: str) -> dict:
    result = run(READ_WIRING, DJANGO_DEBUG="0", DJANGO_SECRET_KEY=LONG_KEY, **env)
    assert result.returncode == 0, result.stderr
    values: dict = json.loads(result.stdout.strip().splitlines()[-1])
    return values


class TelemetryWiringTests(SimpleTestCase):
    def test_off_without_a_key(self):
        self.assertEqual(wiring(POSTHOG_API_KEY=""), {"middleware": False, "handler": None, "host": None})

    def test_a_key_reports_through_the_middleware_and_drfs_handler_to_the_eu(self):
        self.assertEqual(
            wiring(POSTHOG_API_KEY="phc_not_a_real_key"),
            {
                "middleware": True,
                "handler": "posthog.integrations.drf.exception_handler",
                "host": "https://eu.i.posthog.com",
            },
        )


class StripPersonalTests(SimpleTestCase):
    def test_drops_the_email_address_and_query_string_and_keeps_the_rest(self):
        tags = {"email": "a@b.test", "$ip": "1.2.3.4", "$current_url": "https://x.test/api/x/?token=t#f"}
        self.assertEqual(strip_personal({**tags, "$request_method": "GET"}), {"$current_url": "https://x.test/api/x/", "$request_method": "GET"})  # fmt: skip

    @override_settings(
        POSTHOG_MW_CLIENT=None, POSTHOG_MW_PROPERTIES_MAP=strip_personal, POSTHOG_MW_CAPTURE_TRACING_HEADERS=False
    )
    def test_the_middleware_sends_neither_for_a_signed_in_player(self):
        middleware = PosthogContextMiddleware(lambda request: HttpResponse())
        middleware.client = Mock()
        request = RequestFactory().get(
            "/api/campaigns/1/?code=secret", HTTP_X_FORWARDED_FOR="1.2.3.4", HTTP_USER_AGENT="Firefox"
        )
        request.user = cast(Any, SimpleNamespace(is_authenticated=True, pk=7, email="a@b.test"))

        tags = middleware.extract_properties(request)

        self.assertNotIn("email", tags)
        self.assertNotIn("$ip", tags)
        self.assertEqual(tags["$request_path"], "/api/campaigns/1/")
        self.assertEqual(tags["$current_url"], "http://testserver/api/campaigns/1/")
        self.assertNotIn("secret", str(tags))
