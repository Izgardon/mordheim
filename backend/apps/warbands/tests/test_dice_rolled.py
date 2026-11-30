"""A roll of the table's dice roller is told to the campaign's other members (`dice.rolled`), so their screens throw
the same dice (lib/dice-3d)."""

from typing import Any
from unittest import mock

from apps.realtime.services import send_dice_rolled
from apps.users.names import display_name
from apps.warbands.models import Warband, WarbandLog
from apps.warbands.services.dice_rolls import roll_of

from .roster_support import RosterTestCase

ROLL = {"warband": "Monks", "dice": "2D6+1", "rolls": [3, 5], "total": 9, "reason": "Rout test"}


class DiceRolledTests(RosterTestCase):
    def _post(self, payload: dict[str, Any], socket: str | None = "1234.5678") -> Any:
        extra: dict[str, Any] = {"HTTP_X_PUSHER_SOCKET_ID": socket} if socket else {}
        body = {"feature": "dice_roll", "entry_type": "dice_roll", "payload": payload}
        url = f"/api/warbands/{self.warband.id}/logs/"
        with mock.patch("apps.warbands.services.dice_rolls.send_dice_rolled") as send:
            response = self.client.post(url, body, format="json", **extra)
        self.assertEqual(response.status_code, 201, response.content)
        return send

    def test_a_logged_roll_goes_to_the_campaign_skipping_the_rollers_socket(self):
        Warband.objects.filter(id=self.warband.id).update(dice_color="#6b0f1a")

        send = self._post(ROLL)

        expected = {
            "warband_id": self.warband.id,
            "warband": "Monks",
            "player": display_name(self.player),
            "dice": "2D6+1",
            "rolls": [3, 5],
            "total": 9,
            "reason": "Rout test",
            "dice_color": "#6b0f1a",
        }
        send.assert_called_once_with(self.campaign.id, expected, "1234.5678")
        self.assertTrue(WarbandLog.objects.filter(warband=self.warband, feature="dice_roll").exists())

    def test_the_default_colour_reads_as_none_and_a_missing_socket_sends_to_everyone(self):
        send = self._post({"dice": "d66", "rolls": [35], "total": 35}, socket=None)

        roll = send.call_args.args[1]
        self.assertEqual((roll["dice"], roll["reason"], roll["dice_color"]), ("D66", "", None))
        self.assertIsNone(send.call_args.args[2])

    def test_a_payload_that_isnt_a_roll_is_logged_and_tells_nobody(self):
        for payload in (
            {"dice": "2D6; drop", "rolls": [1, 2], "total": 3},
            {"dice": "2D6", "rolls": "3,5", "total": 8},
            {"dice": "2D6", "rolls": [3, True], "total": 4},
            {"dice": "2D6", "rolls": [], "total": 0},
            {"dice": "2D6", "rolls": [3, 5], "total": "8"},
            {"note": "no dice"},
        ):
            with self.subTest(payload=payload):
                self._post(payload).assert_not_called()

    def test_a_workshop_warband_tells_nobody(self):
        Warband.objects.filter(id=self.warband.id).update(in_workshop=True)

        self._post(ROLL).assert_not_called()

    def test_what_for_is_cut_to_a_line(self):
        roll = roll_of({**ROLL, "reason": "  " + "x" * 300})

        self.assertEqual(roll and len(roll["reason"]), 120)

    def test_pusher_gets_it_on_the_events_channel(self):
        with mock.patch("apps.realtime.services.get_pusher_client") as get_client:
            with self.captureOnCommitCallbacks(execute=True):
                send_dice_rolled(self.campaign.id, {"dice": "D6"}, "1.2")

        get_client.return_value.trigger.assert_called_once_with(
            f"private-campaign-{self.campaign.id}-events", "dice.rolled", {"dice": "D6"}, socket_id="1.2"
        )
