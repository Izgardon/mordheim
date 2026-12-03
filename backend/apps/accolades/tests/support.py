"""Shared fixtures for the accolade tests: the pivotal moments' Monks against Rats, in a campaign whose accolades
started before its battles."""

from datetime import UTC, datetime, timedelta
from typing import Any

from apps.accolades.models import UnitAccolade
from apps.battles.models import Battle
from apps.campaigns.models import Campaign
from apps.campaigns.tests.test_pivotal_moments import MomentTestCase

START = datetime(2026, 1, 1, tzinfo=UTC)


class AccoladeTestCase(MomentTestCase):
    def setUp(self) -> None:
        super().setUp()
        Campaign.objects.filter(id=self.campaign.id).update(accolades_from=START)
        self.campaign.refresh_from_db()
        self.battle_count = 0

    def battle(self, winners: list[int], scenario: str = "Street Fight", **fields: Any) -> Battle:
        """An ended battle, each a day after the last."""
        self.battle_count += 1
        ended = START + timedelta(days=self.battle_count)
        return Battle.objects.create(
            campaign=self.campaign,
            created_by_user=self.player,
            scenario=scenario,
            status=Battle.STATUS_ENDED,
            ended_at=ended,
            winner_warband_ids_json=winners,
            number=self.battle_count,
            **fields,
        )

    def awards(self, **filters: Any) -> list[tuple[str, str]]:
        """(unit name, code) of each accolade, in a fixed order."""
        rows = UnitAccolade.objects.filter(**filters).order_by("unit_name", "code", "key")
        return [(row.unit_name, row.code) for row in rows]
