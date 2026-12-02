"""Production refuses half a push configuration; `manage.py vapid_keys` makes a pair py_vapid signs with."""

import base64
from io import StringIO

from cryptography.hazmat.primitives import serialization
from django.core.management import call_command
from django.test import SimpleTestCase
from py_vapid import Vapid  # type: ignore[import-untyped]

from apps.core.tests.test_settings_characterisation import LONG_KEY, READ_SETTINGS, run

GUARD = "VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT (a mailto: address) must be set together."


class PushSettingsTests(SimpleTestCase):
    def test_production_starts_with_all_three_or_none_and_refuses_anything_between(self):
        production = {"DJANGO_DEBUG": "0", "DJANGO_SECRET_KEY": LONG_KEY}
        whole = {"VAPID_PUBLIC_KEY": "pub", "VAPID_PRIVATE_KEY": "priv", "VAPID_SUBJECT": "mailto:w@x.test"}
        none = dict.fromkeys(whole, "")
        for label, env in {"none": none, "all three": whole}.items():
            with self.subTest(case=label):
                self.assertEqual(run(READ_SETTINGS, **production, **env).returncode, 0)
        refused = {
            "a public key alone": {**none, "VAPID_PUBLIC_KEY": "pub"},
            "keys without a subject": {**whole, "VAPID_SUBJECT": ""},
            "a subject that isn't mailto:": {**whole, "VAPID_SUBJECT": "w@x.test"},
            "a subject alone": {**none, "VAPID_SUBJECT": "mailto:w@x.test"},
        }
        for label, env in refused.items():
            with self.subTest(case=label):
                result = run(READ_SETTINGS, **production, **env)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(GUARD, result.stderr)
        dev = run(READ_SETTINGS, DJANGO_DEBUG="1", DJANGO_SECRET_KEY="", **{**none, "VAPID_PUBLIC_KEY": "pub"})
        self.assertEqual(dev.returncode, 0, dev.stderr)  # dev: push is just off

    def test_vapid_keys_prints_a_pair_whose_private_key_signs_for_its_public_key(self):
        out = StringIO()
        call_command("vapid_keys", stdout=out)
        lines = dict(line.split("=", 1) for line in out.getvalue().splitlines())

        vapid = Vapid.from_string(private_key=lines["VAPID_PRIVATE_KEY"])
        public = vapid.public_key.public_bytes(
            serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint
        )
        self.assertEqual(base64.urlsafe_b64encode(public).rstrip(b"=").decode(), lines["VAPID_PUBLIC_KEY"])
        self.assertEqual(len(public), 65)
        self.assertEqual(lines["VAPID_SUBJECT"], "mailto:<an address you read>")
