"""A warband is not deleted while it is in a battle not over or a post battle its player hasn't finished: its side
would vanish from a battle still being played (the permissions audit, 29 Dec 2026)."""

from apps.warbands.models import Warband

from .battle_support import BattleTestCase


class DeleteInBattleTests(BattleTestCase):
    def delete(self, warband: Warband):
        self.client.force_authenticate(user=warband.user)
        return self.client.delete(f"/api/warbands/{warband.id}/")

    def test_refused_while_fighting_and_in_the_post_battle(self):
        battle_id = self.to_active()

        refused = self.delete(self.rival)

        self.assertEqual((refused.status_code, refused.json()["code"]), (400, "warband_in_battle"))
        self.assertIn("Delete it once that battle and its post battle are over.", refused.json()["detail"])
        self.finish(battle_id, [self.warband])
        self.assertEqual(self.delete(self.rival).status_code, 400)  # his post battle is still open
        self.assertTrue(Warband.objects.filter(id=self.rival.id).exists())

    def test_allowed_with_no_battle(self):
        self.assertEqual(self.delete(self.rival).status_code, 204)
