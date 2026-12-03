"""When the campaign accolades are checked: a battle's Injuries step locking in after it ended (its Dead results made
kills), and never a step that can't have settled one."""

from unittest import mock

from apps.battles.tests.battle_support import BattleTestCase, draft, injury_roll, unit_result

CHECK = "apps.battles.services.postbattle.finalise.check_after_battle"


class InjuriesStepTests(BattleTestCase):
    def setUp(self) -> None:
        super().setUp()
        abbess = self.warband.heroes.create(name="Abbess", unit_type="Matriarch", is_leader=True)
        rat = self.rival.heroes.create(name="Rat", unit_type="Assassin", is_leader=True)
        self.a, self.r = f"hero:{abbess.id}", f"hero:{rat.id}"
        self.battle_id = self.to_active({self.player: [self.a], self.viewer: [self.r]})
        self.ok(self.kill(self.player, self.battle_id, self.a, self.r), 201)
        self.finish(self.battle_id, [self.warband])

    def step(self, step: str, results: dict) -> None:
        body = {"step": step, "postbattle_json": draft(results)}
        self.ok(self.post_as(self.viewer, self.url(self.battle_id, "postbattle-step"), body))

    def test_locking_in_injuries_after_the_end_checks_them(self):
        dead = {self.r: unit_result(self.r, rolls=[injury_roll([1, 1], label="Dead")])}
        with mock.patch(CHECK) as check:
            self.step("injuries", dead)
            self.step("injuries", dead)  # again: already applied, nothing settled
        self.assertEqual(check.call_count, 1)
        self.assertEqual(check.call_args.args[0].id, self.battle_id)

        with mock.patch(CHECK) as check:
            self.step("xp", dead)
        check.assert_not_called()
