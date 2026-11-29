"""Ending a battle characterised: End battle, cancels, skipping postbattle and the trading reset (pass 3, step 0).

Fixed: a cancelled participant no longer blocks start (BUG-45; decline in test_battle_decline.py); wins and losses
count once, when the battle ends,
and cancels refuse postbattle (BUG-09, BATL-TEST-03/04; close-postbattle in test_battle_close_postbattle.py); the
trading actions reset once, when each player finishes (BUG-122); a skip uses up the items used in battle (BUG-72); End
needing a winner is decision 8's; decision 4 replaced the creator's End with each player's finish (a battle manager
can still end a stuck fight: test_battle_finish_mine.py).
"""

from collections.abc import Callable
from typing import Any

from apps.battles.models import Battle, BattleEvent
from apps.notifications.models import Notification
from apps.warbands.models import Hero, Warband

from .battle_support import BattleTestCase, draft, status_changed, unit_result


class BattleFinishTests(BattleTestCase):
    def finish_as(self, user: Any, battle_id: int, body: dict[str, Any]) -> Any:
        return self.post_as(user, self.url(battle_id, "finish"), body)

    def test_only_a_battle_manager_ends_the_fight_with_winners_from_the_battle(self):
        # Decision 4: players finish their own battle (finish-mine/); finish/ is a battle manager's End for a stuck
        # fight (BATL-NEW-03), where only the creator could; [] is "No winner" (decision 8)
        battle_id = self.to_active()
        cases: list[tuple[dict[str, Any], str, str]] = [
            ({}, "winners", "winners must be a list"),
            ({"winners": "x"}, "winners", "winners must be a list"),
            ({"winners": ["x"]}, "winners", "winners must contain warband ids"),
            ({"winners": [0]}, "winners", "winners must contain warband ids"),
            ({"winners": [self.warband.id + 999]}, "winners", "winners must be warbands in this battle"),
            (
                {"winners": [self.warband.id], "losers": [self.warband.id]},
                "losers",
                "A warband can't both win and lose",
            ),
        ]
        for body, field, detail in cases:
            with self.subTest(body=body):
                response = self.finish_as(self.campaign_owner, battle_id, body)
                self.assertEqual((response.status_code, response.data["detail"]), (400, detail))
                self.assertEqual((response.data["code"], list(response.data["fields"])), ("invalid", [field]))
        for user in (self.player, self.viewer):  # the creator too
            response = self.finish_as(user, battle_id, {"winners": [self.rival.id]})
            self.assertEqual((response.status_code, response.data["code"]), (403, "not_allowed"))
        self.assertEqual(self.battle(battle_id).status, "active")
        self.ok(self.finish_as(self.campaign_owner, battle_id, {"winner_warband_ids": [self.rival.id]}))  # older body
        self.assertEqual(self.battle(battle_id).winner_warband_ids_json, [self.rival.id])

    def test_end_before_the_battle_starts(self):
        battle_id = self.to_prebattle()
        response = self.finish_as(self.campaign_owner, battle_id, {"winners": [self.warband.id]})
        self.assertEqual(
            (response.status_code, response.data), (400, status_changed("Battle has not started", "prebattle"))
        )

    def test_wins_and_losses_count_once_when_the_battle_ends(self):
        # BUG-09, decision 3: they were added at End battle, and kept by a later cancel
        battle_id = self.to_active()

        data = self.ok(self.finish_as(self.campaign_owner, battle_id, {"winners": [self.warband.id, self.warband.id]})).data  # fmt: skip

        # a manager's End decides the winner, so the battle ends with it and they count now, before any aftermath
        # (William, 29 Nov 2026: "a player shouldnt have to wait on another player to do their aftermath")
        self.assertEqual((self.record(self.warband), self.record(self.rival)), ((1, None), (None, 1)))
        self.assertEqual(
            (data["battle"]["status"], data["battle"]["winner_warband_ids_json"]), ("ended", [self.warband.id])
        )
        self.assertFalse(data["battle"]["results_pending"])
        self.assertEqual(self.statuses(battle_id), ["finished_battle", "finished_battle"])
        self.assertEqual([event["type"] for event in data["events"]], ["battle_entered_postbattle", "battle_ended"])
        payload = {"winner_warband_ids": [self.warband.id], "mode": "manager", "results_pending": False}
        self.assertEqual(data["events"][0]["payload_json"], payload)

        again = self.ok(self.finish(battle_id, [self.rival])).data  # a second End is ignored
        self.assertEqual((again["events"], again["battle"]["winner_warband_ids_json"]), ([], [self.warband.id]))
        self.ok(self.finalize(self.player, battle_id, draft({})))
        self.ok(self.post_as(self.viewer, self.url(battle_id, "skip-postbattle")))
        self.ok(self.post_as(self.viewer, self.url(battle_id, "skip-postbattle")))
        self.assertEqual((self.record(self.warband), self.record(self.rival)), ((1, None), (None, 1)))

    def test_trading_actions_reset_once_at_end(self):
        # BUG-122: they were reset again when the last player finalised, giving back an action spent in between
        hero = Hero.objects.create(warband=self.warband, name="Haggler", unit_type="Champion", trading_action=False)
        battle_id = self.to_active()

        self.finish(battle_id, [self.warband])
        hero.refresh_from_db()
        self.assertTrue(hero.trading_action)

        Hero.objects.filter(id=hero.id).update(trading_action=False)  # he trades while the other side finishes
        self.ok(self.finalize(self.player, battle_id, draft({})))
        hero.refresh_from_db()
        self.assertFalse(hero.trading_action)
        self.ok(self.finalize(self.viewer, battle_id, draft({})))
        hero.refresh_from_db()
        self.assertFalse(hero.trading_action)  # still spent
        self.assertEqual(self.battle(battle_id).status, "ended")
        self.assertEqual(self.event_types(battle_id).count("battle_ended"), 1)  # at End, before either aftermath
        self.assertEqual(self.event_types(battle_id)[-1], "participant_confirmed_postbattle")

    def test_no_winner_records_no_wins_or_losses(self):
        # Decision 8: End battle with "No winner" (an empty list); the battle log says so
        battle_id = self.to_active()

        data = self.ok(self.finish_as(self.campaign_owner, battle_id, {"winners": []})).data
        self.ok(self.finalize(self.player, battle_id, draft({})))
        self.ok(self.finalize(self.viewer, battle_id, draft({})))

        self.assertEqual(data["battle"]["winner_warband_ids_json"], [])
        self.assertEqual(self.battle(battle_id).status, "ended")
        self.assertEqual((self.record(self.warband), self.record(self.rival)), ((None, None), (None, None)))
        complete = self.warband.logs.get(entry_type="complete")
        self.assertEqual(complete.payload, {"result": "no_winner", "with": [], "against": ["Rats"]})

    def test_the_result_is_logged_for_every_warband_when_the_battle_ends(self):
        # Decision 4: a player can finalise before the results are known, so the result log waits for the end; the
        # end is the confirmed results, whatever is left of anyone's aftermath (William, 29 Nov 2026)
        battle_id = self.to_results_pending()
        self.ok(self.finalize(self.player, battle_id, draft({})))
        self.assertFalse(self.warband.logs.filter(entry_type="complete").exists())

        self.ok(self.post_as(self.viewer, self.url(battle_id, "results"), {"winners": [self.warband.id]}))

        self.assertEqual(self.battle(battle_id).status, "ended")
        self.assertEqual(self.statuses(battle_id), ["confirmed_postbattle", "finished_battle"])  # his goes on
        won = self.warband.logs.get(entry_type="complete").payload
        lost = self.rival.logs.get(entry_type="complete").payload
        self.assertEqual(won, {"result": "won", "with": [], "against": ["Rats"]})
        self.assertEqual(lost, {"result": "lost", "with": [], "against": ["Monks"]})


class BattleCancelTests(BattleTestCase):
    def _battle_in(self, phase: str) -> int:
        phases: dict[str, Callable[[], int]] = {
            "inviting": self.create_battle,
            "prebattle": self.to_prebattle,
            "active": self.to_active,
            "postbattle": self.to_postbattle,
        }
        return phases[phase]()

    def _assert_cancelled(self, battle_id: int, by: Any, mode: str) -> None:
        self.assertEqual(self.battle(battle_id).status, "canceled")
        self.assertEqual(self.statuses(battle_id), ["canceled_prebattle", "canceled_prebattle"])
        event = BattleEvent.objects.filter(battle_id=battle_id).last()
        assert event is not None
        expected = ("battle_canceled", {"canceled_by_user_id": by.id, "mode": mode})
        self.assertEqual((event.type, event.payload_json), expected)
        self.assertFalse(Notification.objects.filter(reference_id=str(battle_id), is_resolved=False).exists())

    def test_the_creator_cancels_in_every_phase_before_postbattle(self):
        for phase in ("inviting", "prebattle", "active"):
            with self.subTest(phase=phase):
                battle_id = self._battle_in(phase)
                url = self.url(battle_id, "cancel-battle")
                response = self.post_as(self.viewer, url)
                detail = "Only the battle creator can cancel this battle"
                self.assertEqual((response.status_code, response.data), (403, {"detail": detail}))
                self.ok(self.post_as(self.player, url))
                self._assert_cancelled(battle_id, self.player, "creator")
                events = self.event_types(battle_id)
                self.assertEqual(self.ok(self.post_as(self.player, url)).data["events"], [])  # again: nothing new
                self.assertEqual(self.event_types(battle_id), events)
        Battle.objects.filter(id=battle_id).update(status=Battle.STATUS_ENDED)
        response = self.post_as(self.player, self.url(battle_id, "cancel-battle"))
        self.assertEqual(
            (response.status_code, response.data), (400, status_changed("Battle is already ended", "ended"))
        )

    def test_the_campaign_owner_cancels_in_every_phase_before_postbattle(self):
        def owner_url(battle_id: int) -> str:
            return f"/api/campaigns/{self.campaign.id}/active-battles/{battle_id}/cancel/"

        for phase in ("inviting", "prebattle", "active"):
            with self.subTest(phase=phase):
                battle_id = self._battle_in(phase)
                self.assertEqual(self.post_as(self.player, owner_url(battle_id)).status_code, 403)
                self.assertEqual(self.post_as(self.outsider, owner_url(battle_id)).status_code, 404)
                self.ok(self.post_as(self.campaign_owner, owner_url(battle_id)))
                self._assert_cancelled(battle_id, self.campaign_owner, "campaign_owner")
        self.assertEqual(self.post_as(self.campaign_owner, owner_url(battle_id + 99)).status_code, 404)
        Battle.objects.filter(id=battle_id).update(status=Battle.STATUS_ENDED)
        response = self.post_as(self.campaign_owner, owner_url(battle_id))
        self.assertEqual((response.status_code, response.data), (400, {"detail": "Battle is already ended"}))

    def _cancel_after_one_finalised(self, cancel_as: Any, url: str) -> tuple[int, Any]:
        hero = Hero.objects.create(warband=self.warband, name="Abbess", unit_type="Matriarch")
        battle_id = self.to_results_pending({self.player: [f"hero:{hero.id}"], self.viewer: []})
        self.ok(self.finalize(self.player, battle_id, draft({f"hero:{hero.id}": unit_result(f"hero:{hero.id}", xp=3)})))
        self.assertEqual(self.statuses(battle_id), ["confirmed_postbattle", "finished_battle"])
        return battle_id, self.post_as(cancel_as, url.format(battle=battle_id))

    def assert_refused_in_postbattle(self, battle_id: int, response: Any) -> None:
        expected = {"detail": "Postbattle can't be cancelled; close it instead", "code": "use_close_postbattle"}
        self.assertEqual((response.status_code, response.data), (400, expected))
        self.assertEqual(self.battle(battle_id).status, "postbattle")
        self.assertEqual(self.statuses(battle_id), ["confirmed_postbattle", "finished_battle"])

    def test_a_creator_cancel_in_postbattle_is_refused(self):
        # BUG-09, BATL-TEST-03: it rewrote confirmed rows as cancelled while their XP, gold and items stayed applied
        battle_id, response = self._cancel_after_one_finalised(
            self.player, f"{self.battles_url()}{{battle}}/cancel-battle/"
        )
        self.assert_refused_in_postbattle(battle_id, response)

    def test_an_owner_cancel_in_postbattle_is_refused(self):
        # BUG-09, BATL-TEST-04
        url = f"/api/campaigns/{self.campaign.id}/active-battles/{{battle}}/cancel/"
        battle_id, response = self._cancel_after_one_finalised(self.campaign_owner, url)
        self.assert_refused_in_postbattle(battle_id, response)

    def test_a_cancelled_participant_no_longer_blocks_start(self):
        # BUG-45: the cancelled row counted, so start waited for ever; now only those still in must be ready
        Warband.objects.create(campaign=self.campaign, user=self.manager, name="Crows")
        battle_id = self.to_prebattle([self.viewer, self.manager])
        self.ok(self.post_as(self.manager, self.url(battle_id, "cancel")))
        self.assertEqual(
            (self.battle(battle_id).status, self.statuses(battle_id)),
            ("prebattle", ["joined_prebattle", "canceled_prebattle", "joined_prebattle"]),
        )
        self.assertEqual(self.battle_events.call_args.args[2]["reason"], "participant_canceled_prebattle")

        for user in (self.player, self.viewer):
            self.ok(self.post_as(user, self.url(battle_id, "ready"), {"ready": True}))
        data = self.ok(self.post_as(self.player, self.url(battle_id, "start"))).data

        self.assertEqual(self.statuses(battle_id), ["in_battle", "canceled_prebattle", "in_battle"])
        self.assertEqual(sorted(data["events"][0]["payload_json"]["participant_user_ids"]), sorted([self.player.id, self.viewer.id]))  # fmt: skip

    def test_a_cancel_that_leaves_one_player_cancels_the_battle(self):
        # BUG-45: an invitee's cancel left the battle inviting for ever; with fewer than two left it is cancelled
        battle_id = self.create_battle()
        self.ok(self.post_as(self.viewer, self.url(battle_id, "cancel")))

        self.assertEqual(
            (self.battle(battle_id).status, self.statuses(battle_id)),
            ("canceled", ["canceled_prebattle", "canceled_prebattle"]),
        )
        last = BattleEvent.objects.filter(battle_id=battle_id).last()
        assert last is not None
        self.assertEqual((last.type, last.payload_json), ("battle_canceled", {"canceled_by_user_id": self.viewer.id, "mode": "participants_left"}))  # fmt: skip
        self.assertFalse(Notification.objects.filter(reference_id=str(battle_id), is_resolved=False).exists())

    def test_participants_cannot_cancel_once_the_battle_starts(self):
        battle_id = self.to_active()
        for battle_status, detail in (
            (Battle.STATUS_ACTIVE, "Cannot cancel during or after battle"),
            (Battle.STATUS_POSTBATTLE, "Cannot cancel during or after battle"),
            (Battle.STATUS_ENDED, "Cannot cancel during or after battle"),
            (Battle.STATUS_CANCELED, "Battle is already canceled"),
        ):
            with self.subTest(status=battle_status):
                pending = (
                    battle_status == Battle.STATUS_POSTBATTLE
                )  # pending: a decided one ends (test_battle_decided_postbattle.py)
                Battle.objects.filter(id=battle_id).update(status=battle_status, results_pending=pending)
                response = self.post_as(self.viewer, self.url(battle_id, "cancel"))
                self.assertEqual((response.status_code, response.data), (400, status_changed(detail, battle_status)))


class BattleSkipTests(BattleTestCase):
    def test_skip_and_finalise_outside_postbattle(self):
        battle_id = self.to_active()  # decision 4: a player's postbattle opens when he finishes his battle
        for action, detail in (
            ("skip-postbattle", "You must enter postbattle before leaving"),
            ("finalize-postbattle", "You must enter postbattle before finalizing"),
        ):
            with self.subTest(action=action):
                response = self.post_as(self.viewer, self.url(battle_id, action))
                self.assertEqual((response.status_code, response.data), (400, {"detail": detail}))
        Battle.objects.filter(id=battle_id).update(status=Battle.STATUS_CANCELED)
        for action in ("skip-postbattle", "finalize-postbattle"):
            with self.subTest(action=action, status="canceled"):
                response = self.post_as(self.viewer, self.url(battle_id, action))
                self.assertEqual(
                    (response.status_code, response.data), (400, status_changed("Battle was canceled", "canceled"))
                )

    def test_a_skip_or_finalise_after_finishing_changes_nothing(self):
        battle_id = self.to_postbattle()
        self.ok(self.post_as(self.player, self.url(battle_id, "skip-postbattle")))
        self.assertTrue(self.participant(battle_id, self.player).skipped_postbattle)
        events = self.event_types(battle_id)
        self.assertEqual(self.ok(self.post_as(self.player, self.url(battle_id, "skip-postbattle"))).data["events"], [])
        response = self.post_as(self.player, self.url(battle_id, "finalize-postbattle"))  # skipped: too late
        self.assertEqual((response.status_code, response.data["code"]), (400, "postbattle_skipped"))
        self.assertEqual(self.event_types(battle_id), events)

        self.ok(self.finalize(self.viewer, battle_id, draft({})))
        self.assertEqual(self.ok(self.finalize(self.viewer, battle_id, draft({}))).data["events"], [])  # retried
