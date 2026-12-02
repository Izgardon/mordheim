"""Phone notifications' API: what Account reads, a device turning them on and off, the kinds and the test push."""

from django.test import override_settings
from rest_framework.test import APITestCase

from apps.push.models import PushPreferences, PushSubscription
from apps.users.tests.auth_support import make_user

from .push_support import AUTH, FCM, P256DH, PUBLIC_KEY, PushMixin, add_device

PUSH = "/api/push/"
SUBSCRIPTIONS = "/api/push/subscriptions/"
REMOVE = "/api/push/subscriptions/remove/"
TEST = "/api/push/test/"
IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile Safari/604.1"
KINDS = ["battle_invite", "battle_ready", "battle_result_request", "trade_request", "bounty_claim"]


def subscription(endpoint: str = f"{FCM}abc") -> dict:
    return {"endpoint": endpoint, "keys": {"p256dh": P256DH, "auth": AUTH}, "expirationTime": None}


class PushOffTests(APITestCase):
    def setUp(self) -> None:
        self.user = make_user("anna@example.com", "Anna")
        self.client.force_authenticate(self.user)

    def test_with_no_keys_nothing_is_offered_and_every_write_but_removal_is_refused(self):
        self.assertEqual(self.client.get(PUSH).data, {"enabled": False, "public_key": None, "kinds": []})
        for url, method, body in (
            (SUBSCRIPTIONS, "post", subscription()),
            (TEST, "post", {}),
            (PUSH, "patch", {"kinds": {"trade_request": False}}),
        ):
            with self.subTest(url=url):
                response = getattr(self.client, method)(url, body, format="json")
                self.assertEqual((response.status_code, response.data["code"]), (503, "push_off"))
        self.assertEqual(self.client.post(REMOVE, {"endpoint": f"{FCM}abc"}, format="json").status_code, 204)

    @override_settings(VAPID_PUBLIC_KEY="key", VAPID_PRIVATE_KEY="", VAPID_SUBJECT="mailto:t@x.test")
    def test_half_a_configuration_is_off(self):
        self.assertFalse(self.client.get(PUSH).data["enabled"])

    def test_signed_out_is_refused(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(PUSH).status_code, 401)


class PushApiTests(PushMixin, APITestCase):
    def setUp(self) -> None:
        self.start_push()
        self.user = make_user("anna@example.com", "Anna")
        self.client.force_authenticate(self.user)

    def test_account_reads_the_public_key_and_every_kind_on_in_one_query(self):
        with self.assertNumQueries(1):  # the preferences
            data = self.client.get(PUSH).data

        self.assertEqual((data["enabled"], data["public_key"]), (True, PUBLIC_KEY))
        self.assertEqual([kind["kind"] for kind in data["kinds"]], KINDS)
        self.assertEqual(data["kinds"][0], {"kind": "battle_invite", "label": "Battle invitations", "on": True})
        self.assertTrue(all(kind["on"] for kind in data["kinds"]))

    def test_kinds_turn_off_and_on_and_an_unknown_kind_is_refused(self):
        data = self.client.patch(PUSH, {"kinds": {"trade_request": False, "bounty_claim": False}}, format="json").data
        self.assertEqual([kind["kind"] for kind in data["kinds"] if not kind["on"]], ["trade_request", "bounty_claim"])

        self.client.patch(PUSH, {"kinds": {"trade_request": True}}, format="json")
        self.assertEqual(PushPreferences.objects.get(user=self.user).kinds_off, ["bounty_claim"])

        response = self.client.patch(PUSH, {"kinds": {"carrier_pigeon": False}}, format="json")
        self.assertEqual((response.status_code, response.data["code"]), (400, "push_unknown_kind"))
        self.assertEqual(PushPreferences.objects.get(user=self.user).kinds_off, ["bounty_claim"])

    def test_a_device_subscribes_once_and_moves_to_whoever_signs_in_on_it(self):
        response = self.client.post(SUBSCRIPTIONS, subscription(), format="json", HTTP_USER_AGENT=IPHONE)
        self.assertEqual(response.status_code, 201)
        self.client.post(SUBSCRIPTIONS, subscription(), format="json", HTTP_USER_AGENT=IPHONE)  # again: one row
        row = PushSubscription.objects.get()
        self.assertEqual((row.user, row.p256dh, row.auth, row.label), (self.user, P256DH, AUTH, "Safari on iPhone"))

        other = make_user("bruno@example.com", "Bruno")
        self.client.force_authenticate(other)
        self.client.post(SUBSCRIPTIONS, subscription(), format="json")
        self.assertEqual(PushSubscription.objects.get().user, other)

    def test_only_a_browsers_push_service_is_taken(self):
        for endpoint in (
            "https://internal.example.com/push",
            "http://fcm.googleapis.com/fcm/send/abc",
            "https://fcm.googleapis.com.evil.test/abc",
            "https://fcm.googleapis.com:8443/abc",
        ):
            with self.subTest(endpoint=endpoint):
                response = self.client.post(SUBSCRIPTIONS, subscription(endpoint), format="json")
                self.assertEqual((response.status_code, response.data["code"]), (400, "push_unknown_service"))
        for endpoint in (
            "https://updates.push.services.mozilla.com/wpush/v2/abc",
            "https://web.push.apple.com/QAbc",
            "https://wns2-db5p.notify.windows.com/w/?token=abc",
        ):
            with self.subTest(endpoint=endpoint):
                self.assertEqual(
                    self.client.post(SUBSCRIPTIONS, subscription(endpoint), format="json").status_code, 201
                )
        bad_keys = {"endpoint": f"{FCM}x", "keys": {"p256dh": "not base64!", "auth": AUTH}}
        response = self.client.post(SUBSCRIPTIONS, bad_keys, format="json")
        self.assertEqual((response.status_code, response.data["code"]), (400, "push_bad_keys"))

    def test_a_device_unsubscribes_only_its_own_row(self):
        mine = add_device(self.user)
        theirs = add_device(make_user("bruno@example.com", "Bruno"))

        self.assertEqual(self.client.post(REMOVE, {"endpoint": theirs.endpoint}, format="json").status_code, 204)
        self.client.post(REMOVE, {"endpoint": mine.endpoint}, format="json")

        self.assertEqual(list(PushSubscription.objects.values_list("id", flat=True)), [theirs.id])

    def test_the_test_push_goes_to_each_of_my_devices_whatever_i_turned_off(self):
        response = self.client.post(TEST)
        self.assertEqual((response.status_code, response.data["code"]), (400, "no_devices"))
        self.assertEqual(response.data["detail"], "Turn on notifications on this device first.")

        add_device(self.user, "phone")
        add_device(self.user, "laptop")
        add_device(make_user("bruno@example.com", "Bruno"))
        PushPreferences.objects.create(user=self.user, kinds_off=KINDS)
        with self.captureOnCommitCallbacks(execute=True):
            response = self.client.post(TEST)

        self.assertEqual(response.data, {"sent": 2})
        test = {"title": "Mordheim Chronicler", "body": "Notifications are on for this device.", "url": "/account"}
        self.assertEqual(
            self.pushed(),
            [
                (f"{FCM}{self.user.pk}-phone", {**test, "tag": "test"}),
                (f"{FCM}{self.user.pk}-laptop", {**test, "tag": "test"}),
            ],
        )
