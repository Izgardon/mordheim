"""A battle's phones: the invitee's invitation (a bell notification) and, once everyone has accepted, `battle_ready`
for everyone but the player whose acceptance opened prebattle."""

from apps.battles.tests.battle_support import BattleTestCase

from .push_support import FCM, PushMixin, add_device


class BattlePushTests(PushMixin, BattleTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.start_push()
        add_device(self.player)
        add_device(self.viewer)

    def test_the_invitee_is_invited_and_the_creator_told_when_it_is_ready(self):
        with self.captureOnCommitCallbacks(execute=True):
            battle_id = self.create_battle()
        campaign = self.campaign.name
        self.assertEqual(
            self.pushed(),
            [
                (
                    f"{FCM}{self.viewer.pk}-phone",
                    {
                        "title": "Battle invitation",
                        "body": f"playe invites you to Bridge in {campaign}.",
                        "url": f"/campaigns/{self.campaign.id}",
                        "tag": f"battle_invite-{battle_id}",
                    },
                )
            ],
        )

        self.webpush.reset_mock()
        with self.captureOnCommitCallbacks(execute=True):
            self.ok(self.post_as(self.viewer, self.url(battle_id, "join")))

        ready = {
            "title": "Battle ready",
            "body": f"Everyone has accepted. Pre-battle is open for Bridge in {campaign}.",
            "url": f"/campaigns/{self.campaign.id}/battles/{battle_id}/prebattle",
            "tag": f"battle_ready-{battle_id}",
        }
        self.assertEqual(self.pushed(), [(f"{FCM}{self.player.pk}-phone", ready)])  # not the viewer, who accepted
