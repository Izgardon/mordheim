"""The server words every push (apps.push.kinds)."""

from django.test import SimpleTestCase

from apps.push.kinds import KINDS, message


class PushWordingTests(SimpleTestCase):
    def test_each_kind_says_who_what_and_where_and_opens_its_page(self):
        cases = {
            "battle_invite": (
                {"campaign_id": 4, "battle_id": 9, "created_by_user_label": "Anna", "scenario": "Skirmish"},
                ("Battle invitation", "Anna invites you to Skirmish in Crown.", "/campaigns/4"),
            ),
            "battle_ready": (
                {"campaign_id": 4, "battle_id": 9, "scenario": ""},
                (
                    "Battle ready",
                    "Everyone has accepted. Pre-battle is open for your battle in Crown.",
                    "/campaigns/4/battles/9/prebattle",
                ),
            ),
            "battle_result_request": (
                {"campaign_id": 4, "created_by_user_label": "Anna", "scenario": "Occupy"},
                ("Result to approve", "Anna reported Occupy in Crown. Approve or decline it.", "/campaigns/4"),
            ),
            "trade_request": (
                {"campaign_id": 4, "from_user": {"label": "Bruno"}},
                ("Trade offer", "Bruno wants to trade with you in Crown.", "/campaigns/4"),
            ),
            "bounty_claim": (
                {"campaign_id": 4, "claimant_user_name": "Bruno", "target_name": "Jorg", "amount": 35},
                ("Bounty claim", "Bruno claims your 35 gc bounty on Jorg in Crown.", "/campaigns/4"),
            ),
        }
        self.assertEqual(set(cases), set(KINDS))
        for kind, (payload, expected) in cases.items():
            with self.subTest(kind=kind):
                text = message(kind, payload, "Crown", "9")
                self.assertEqual((text.title, text.body, text.url, text.tag), (*expected, f"{kind}-9"))

    def test_a_campaign_with_no_name_reads_as_yours(self):
        text = message("battle_invite", {"campaign_id": 4}, "", "9")
        self.assertEqual(text.body, "A player invites you to a battle in your campaign.")
