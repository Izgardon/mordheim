"""Every bell notification also goes to the player's phones, after commit and in the background, unless he turned
its kind off; prebattle opening is pushed as `battle_ready`; a device its push service has dropped is deleted."""

from typing import Any
from unittest import mock

import requests
from django.test import TestCase
from pywebpush import WebPushException  # type: ignore[import-untyped]

from apps.campaigns.models import Campaign
from apps.notifications.models import Notification
from apps.notifications.utils import create_notification
from apps.push.models import PushPreferences, PushSubscription
from apps.push.services.sending import notify
from apps.users.tests.auth_support import make_user

from .push_support import FCM, PushMixin, add_device

TRADE = {"campaign_id": 0, "from_user": {"id": 1, "label": "Bruno"}}


def refused(status: int) -> WebPushException:
    return WebPushException("refused", response=mock.Mock(status_code=status))


class PushSendingTests(PushMixin, TestCase):
    def setUp(self) -> None:
        self.start_push()
        self.anna = make_user("anna@example.com", "Anna")
        self.campaign = Campaign.objects.create(name="The Shattered Crown", join_code="ABC123")
        self.trade = {**TRADE, "campaign_id": self.campaign.id}

    def notify_trade(self, user: Any, reference: str = "t1") -> Notification:
        with self.captureOnCommitCallbacks(execute=True):
            return create_notification(
                user.id, Notification.TYPE_TRADE_REQUEST, reference, self.campaign.id, self.trade
            )

    def test_a_bell_notification_is_pushed_in_the_servers_words_after_commit(self):
        add_device(self.anna)

        with self.captureOnCommitCallbacks(execute=False) as callbacks:
            create_notification(self.anna.id, Notification.TYPE_TRADE_REQUEST, "t1", self.campaign.id, self.trade)
        self.webpush.assert_not_called()  # nothing before commit
        for callback in callbacks:
            callback()

        message = {
            "title": "Trade offer",
            "body": "Bruno wants to trade with you in The Shattered Crown.",
            "url": f"/campaigns/{self.campaign.id}",
            "tag": "trade_request-t1",
        }
        self.assertEqual(self.pushed(), [(f"{FCM}{self.anna.pk}-phone", message)])
        kwargs = self.webpush.call_args.kwargs
        self.assertEqual((kwargs["timeout"], kwargs["vapid_claims"]), (5, {"sub": "mailto:t@x.test"}))
        self.assertIsNotNone(PushSubscription.objects.get().last_used_at)

    def test_a_kind_turned_off_and_a_player_with_no_device_get_nothing(self):
        PushPreferences.objects.create(user=self.anna, kinds_off=["trade_request"])
        add_device(self.anna)
        self.notify_trade(self.anna)
        self.notify_trade(make_user("bruno@example.com", "Bruno"))

        self.webpush.assert_not_called()

    def test_who_to_push_is_one_query_however_many_players(self):
        users = [make_user(f"p{n}@example.com", f"P{n}") for n in range(4)]
        for user in users:
            add_device(user)
        PushPreferences.objects.create(user=users[0], kinds_off=["battle_ready"])
        deleted = make_user("gone@example.com", "Gone", is_active=False)
        add_device(deleted)

        ids = [*(user.id for user in users), deleted.id]
        with self.captureOnCommitCallbacks(execute=True):
            with self.assertNumQueries(1):  # the devices, less the kind turned off, with the campaign's name
                sent = notify(ids, "battle_ready", {"campaign_id": self.campaign.id}, self.campaign.id, "1")

        self.assertEqual((sent, self.webpush.call_count), (3, 3))
        self.assertEqual(
            {body["body"] for _, body in self.pushed()},
            {"Everyone has accepted. Pre-battle is open for your battle in The Shattered Crown."},
        )

    def test_a_device_its_push_service_dropped_is_deleted_and_a_failure_keeps_it(self):
        gone = add_device(self.anna, "gone")
        expired = add_device(self.anna, "expired")
        busy = add_device(self.anna, "busy")
        offline = add_device(self.anna, "offline")
        self.webpush.side_effect = [refused(410), refused(404), refused(429), requests.ConnectTimeout()]

        self.notify_trade(self.anna)

        self.assertEqual(set(PushSubscription.objects.values_list("id", flat=True)), {busy.id, offline.id})
        self.assertNotIn(gone.id, PushSubscription.objects.values_list("id", flat=True))
        self.assertNotIn(expired.id, PushSubscription.objects.values_list("id", flat=True))

    def test_with_push_off_nothing_is_read_or_sent(self):
        add_device(self.anna)
        self.webpush.reset_mock()
        with self.settings(VAPID_PRIVATE_KEY=""), self.assertNumQueries(0):
            self.assertEqual(notify([self.anna.id], "trade_request", self.trade, self.campaign.id, "t1"), 0)
