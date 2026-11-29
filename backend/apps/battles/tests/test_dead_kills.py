"""Real kills (William, 29 Nov 2026: "just dead result"): a take-down becomes its killer's kill when the victim's owner
locks in a serious injury result of Dead for him in his aftermath, and an Undo of that roll takes it back
(services/postbattle/dead_kills.py)."""

from typing import Any

from apps.battles.models import BattleKill

from .battle_support import BattleTestCase, draft, injury_roll, unit_result

DEAD, RECOVERED = injury_roll([1, 1], label="Dead"), injury_roll([4, 5], label="Full Recovery")


class DeadKillTests(BattleTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.abbess = self.warband.heroes.create(name="Abbess", unit_type="Matriarch", is_leader=True)
        self.rat = self.rival.heroes.create(name="Rat", unit_type="Assassin", is_leader=True)
        group = self.rival.henchmen_groups.create(name="Verminkin", unit_type="Verminkin")
        self.runt, self.squeak = group.henchmen.create(name="Runt"), group.henchmen.create(name="Squeak")
        self.a, self.r = f"hero:{self.abbess.id}", f"hero:{self.rat.id}"
        self.u, self.q = f"henchman:{self.runt.id}", f"henchman:{self.squeak.id}"
        self.battle_id = self.to_active({self.player: [self.a], self.viewer: [self.r, self.u, self.q]})
        for victim in (self.r, self.u, self.q):
            self.ok(self.kill(self.player, self.battle_id, self.a, victim), 201)
        self.finish(self.battle_id, [self.warband])

    def rolled(self, **rolls: list[dict[str, Any]]) -> Any:
        """The victims' owner saves his aftermath with these rolls (by unit key)."""
        results = {key: unit_result(key, rolls=rolls.get(key, [])) for key in (self.r, self.u, self.q)}
        body = {"postbattle_json": draft(results)}
        return self.ok(self.post_as(self.viewer, self.url(self.battle_id, "postbattle"), body))

    def killed(self) -> list[str]:
        """The victims whose take-down is a kill."""
        rows = BattleKill.objects.filter(battle_id=self.battle_id, killed=True, voided_at__isnull=True)
        return sorted(str(row.victim_unit_key) for row in rows)

    def test_a_dead_result_makes_the_take_down_a_kill_and_its_undo_takes_it_back(self):
        self.rolled(**{self.r: [DEAD]})
        self.assertEqual(self.killed(), [self.r])

        self.rolled()  # Undo

        self.assertEqual(self.killed(), [])

    def test_only_the_dead_result_counts(self):
        self.rolled(**{self.r: [RECOVERED]})
        self.assertEqual(self.killed(), [])

        self.rolled(**{self.r: [DEAD, RECOVERED]})  # re-rolled after a Dead: he lives

        self.assertEqual(self.killed(), [])

    def test_a_henchman_is_his_own_victim(self):
        self.rolled(**{self.u: [injury_roll([1], "d6", label="Dead")], self.q: [injury_roll([5], "d6")]})

        self.assertEqual(self.killed(), [self.u])

    def test_a_take_down_added_after_the_dead_roll_is_a_kill_from_the_start(self):
        BattleKill.objects.filter(battle_id=self.battle_id, victim_hero=self.rat).delete()
        self.rolled(**{self.r: [DEAD]})

        self.ok(self.kill(self.player, self.battle_id, self.a, self.r, source="postbattle"), 201)

        self.assertEqual(self.killed(), [self.r])

    def test_a_typed_in_victim_never_becomes_a_kill(self):
        self.ok(self.kill(self.player, self.battle_id, self.a, victim_name="Ogre", source="postbattle"), 201)
        self.rolled(**{self.r: [DEAD]})

        typed = BattleKill.objects.get(battle_id=self.battle_id, victim_name="Ogre")
        self.assertFalse(typed.killed)
        self.assertEqual(self.killed(), [self.r])
