"""A chart rolled in battle (William, 2 Dec 2026): `battle_roll` marks a chart the book has rolled as the game starts
or at the start of each turn. The seeder reads it from the rules file, a preset's copy carries it to the campaign, and
the chart form writes it."""

import json
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase

from apps.campaign_presets.models import CampaignPreset, CampaignPresetChart
from apps.campaign_presets.seeding import seed_presets
from apps.campaign_presets.services.charts import copy_charts
from apps.campaigns.models import Campaign, CampaignChart, CampaignType

SOURCE = {
    "rules": [],
    "charts": [
        {"title": "Seaside Situations", "dice": "D66", "battle_roll": "each_turn", "rows": [{"result": "11-15"}]},
        {"title": "Spring weather", "dice": "2D6", "battle_roll": "game_start", "rows": [{"result": "2-3"}]},
        {"title": "Booty", "dice": "2D6", "rows": [{"result": "2"}]},
    ],
}

# Each published campaign's charts the book rolls during a battle, as the rules files flag them
FLAGGED = {
    ("albion", "Weather", "game_start"),
    ("border-town-burning", "Perilous phenomenon", "each_turn"),
    ("border-town-burning", "Weather", "game_start"),
    ("khemri", "Weather conditions", "game_start"),
    ("mousillon", "Mousillon random encounters", "each_turn"),
    ("mutiny-in-marienburg", "Seaside Situations", "each_turn"),
    ("mutiny-in-marienburg", "Spring weather", "game_start"),
    ("mutiny-in-marienburg", "Summer weather", "game_start"),
    ("mutiny-in-marienburg", "Autumn weather", "game_start"),
    ("mutiny-in-marienburg", "Winter weather", "game_start"),
    ("nemesis-crown", "Strange events", "each_turn"),
    ("sartosa", "Random encounter", "each_turn"),
    ("sartosa", "Weather", "game_start"),
    ("sylvania", "Light", "game_start"),
}


class ChartBattleRollSeedTests(TestCase):
    @classmethod
    def setUpTestData(cls) -> None:
        CampaignType.objects.create(slug="mordheim", name="Mordheim 1a", grade="1a", always_on=True)

    def seed(self, source: dict) -> None:
        with TemporaryDirectory() as presets, TemporaryDirectory() as rules:
            (Path(presets) / "test.json").write_text(
                json.dumps({"slug": "test", "name": "Test", "rules": "test"}), encoding="utf-8"
            )
            (Path(rules) / "test.json").write_text(json.dumps(source), encoding="utf-8")
            seed_presets(Path(presets), Path(rules))

    def test_the_seeder_keeps_each_charts_battle_roll_and_a_copy_carries_it(self) -> None:
        self.seed(SOURCE)
        self.assertEqual(
            list(CampaignPresetChart.objects.order_by("order").values_list("title", "battle_roll")),
            [("Seaside Situations", "each_turn"), ("Spring weather", "game_start"), ("Booty", "")],
        )

        preset = CampaignPreset.objects.prefetch_related("charts__rows").get(slug="test")
        campaign = Campaign.objects.create(name="Ours", join_code="ABC123", preset=preset)
        copy_charts(campaign, preset)
        self.assertEqual(
            list(CampaignChart.objects.filter(campaign=campaign).order_by("order").values_list("title", "battle_roll")),
            [("Seaside Situations", "each_turn"), ("Spring weather", "game_start"), ("Booty", "")],
        )

    def test_a_moment_we_dont_know_stops_the_run(self) -> None:
        odd = {
            "rules": [],
            "charts": [{"title": "Odd", "dice": "D6", "battle_roll": "each_phase", "rows": [{"result": "1"}]}],
        }
        with self.assertRaisesMessage(CommandError, "each_phase"):
            self.seed(odd)

    def test_the_real_sources_flag_each_campaigns_battle_charts(self) -> None:
        call_command("seed_settings", stdout=StringIO())
        call_command("seed_warband_types", stdout=StringIO())
        call_command("seed_exploration_charts", stdout=StringIO())
        call_command("seed_campaign_presets", stdout=StringIO())

        flagged = CampaignPresetChart.objects.exclude(battle_roll="").exclude(preset__slug__endswith="-annual")
        self.assertEqual(set(flagged.values_list("preset__slug", "title", "battle_roll")), FLAGGED)
        self.assertFalse(flagged.filter(rule__isnull=False).exists())
