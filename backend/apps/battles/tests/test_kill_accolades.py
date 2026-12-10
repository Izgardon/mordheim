"""The accolades a take-down earns as the fight stands ride its `unit_kill_recorded` event (William, 10 Dec 2026: the
medal drops onto the killer's card), so the kill's answer and its broadcast say so; nothing else is written for them
until the battle ends."""

from typing import Any

from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.accolades.models import UnitAccolade
from apps.battles.models import BattleEvent

from .battle_support import BattleTestCase


class KillAccoladeTests(BattleTestCase):
    def setUp(self) -> None:
        super().setUp()
        self.hero = self.warband.heroes.create(name="Abbess", unit_type="Matriarch")
        self.rats = [self.rival.heroes.create(name=f"Rat {n}", unit_type="Verminkin") for n in range(1, 5)]
        self.h = f"hero:{self.hero.id}"
        self.keys = [f"hero:{rat.id}" for rat in self.rats]
        self.battle_id = self.to_active({self.player: [self.h], self.viewer: self.keys})

    def kill_event(self, victim: str | None = None, **body: Any) -> dict[str, Any]:
        response = self.ok(self.kill(self.player, self.battle_id, self.h, victim, **body), 201)
        events: list[dict[str, Any]] = [
            event for event in response.data["events"] if event["type"] == "unit_kill_recorded"
        ]
        return events[-1]

    def test_the_kill_that_earns_one_carries_its_codes_in_its_answer_and_its_stored_event(self):
        first = self.kill_event(self.keys[0], how="melee")
        self.assertEqual(first["payload_json"]["accolades"], ["first_blood"])
        stored = BattleEvent.objects.get(id=first["id"]).payload_json
        self.assertEqual(stored["accolades"], ["first_blood"])

        self.assertNotIn("accolades", self.kill_event(self.keys[1], how="other")["payload_json"])
        self.assertEqual(self.kill_event(self.keys[2], how="other")["payload_json"]["accolades"], ["rampage"])
        self.assertFalse(UnitAccolade.objects.exists())  # written only when the battle ends

    def test_the_broadcast_carries_them_too(self):
        event = self.kill_event(self.keys[0], how="magic")
        sent = [call.args[2] for call in self.battle_events.call_args_list]
        carried = [entry for entry in sent if entry.get("id") == event["id"]]
        self.assertTrue(carried, sent)
        self.assertEqual(carried[-1]["payload_json"]["accolades"], ["first_blood", "spellslinger"])

    def test_no_enemy_or_accolades_off_earns_none(self):
        self.assertNotIn("accolades", self.kill_event(victim_name="An ogre")["payload_json"])
        self.campaign_settings.accolades = False
        self.campaign_settings.save(update_fields=["accolades"])
        self.assertNotIn("accolades", self.kill_event(self.keys[0], how="melee")["payload_json"])

    def test_it_costs_one_read_and_two_more_only_when_earned(self):
        self.client.force_authenticate(user=self.player)
        url = self.url(self.battle_id, "unit-kill")

        def count(victim: str) -> int:
            with CaptureQueriesContext(connection) as captured:
                self.ok(self.client.post(url, {"killer_unit_key": self.h, "victim_unit_key": victim}), 201)
            return len(captured)

        earned, none = count(self.keys[0]), count(self.keys[1])  # First Blood, then nothing
        self.assertEqual(earned - none, 2)  # the campaign's settings and the event's update
        self.assertLessEqual(earned, 17)
