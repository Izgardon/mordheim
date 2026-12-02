"""A campaign's charts: the dice tables a player looks up mid-game (William, 19 Nov 2026).

A chart is a title, a line or two on when it is rolled, the dice it is rolled on and a row per result. The shape is
the exploration chart's rather than a grid of cells, because the published campaigns' tables are mostly *prose*: a
monster table's row is a name alone ("D3 Cultists of Chaos"), a weather table's is a name and a short effect, and
Marienburg's Seaside Situations give each D66 result a name and a paragraph. One shape reads all of them, and a
nested sub-table of two or three lines rides inside its row's text (William: "a rule can keep a small table").

Nothing here is applied, rolled or logged: a chart is read, as a campaign rule is.
"""

from django.db import models

from .campaign import Campaign

MAX_CHART_ROW_TEXT = 4000
# The dice a chart is rolled on, as the pages spell them; blank for a chart with no dice of its own.
CHART_DICE = ("D3", "D6", "2D6", "3D6", "D66", "D100")
# When a chart is rolled in battle (William, 2 Dec 2026: "flag the correct chart"): once as the game starts (the
# weather, the light) or at the start of each turn (random happenings, encounters); blank for any other chart. The
# battle screen offers a flagged chart's roll at that moment and posts the result to the battle feed.
GAME_START = "game_start"
EACH_TURN = "each_turn"
BATTLE_ROLLS = (GAME_START, EACH_TURN)
BATTLE_ROLL_CHOICES = [(GAME_START, "At the start of the game"), (EACH_TURN, "At the start of each turn")]


class CampaignChart(models.Model):
    """One of the campaign's charts, with its place in the list. Its owner and admins write and order them; every
        member reads them. `note` carries what is true of the whole chart rather than one row: the modifiers, and what
        to do with a result the chart sends on elsewhere.

        A chart may instead **belong to something** (William, 20 Nov 2026: "charts should only really be used for clear
        reference charts"). Then it is that owner's own table: it shows inside the owner and is left out of the Charts
        list, so a table of any size need not pretend to be a chart a player looks up. Two owners, because a random
        occurrence is a trigger, one big table, and sub-tables hanging off single results, and a location has tables of its
    own:

        - `rule`: the rule's own table (Khemri's Complex trap under its Traps rule).
        - `row`: one result's own table (Border Town Burning's Curious bloom, a result of Perilous phenomenon, and its
          Thunder and lightning, a result of the Weather chart).
        - `location`: one of a location's own tables (the Altar of the Horned Rat's), several to a location.

        It is the same model and the same renderer whichever owns it; owning a table is all that tells them apart, and a
        chart with neither is one the player looks up.
    """

    campaign = models.ForeignKey(Campaign, related_name="charts", on_delete=models.CASCADE)
    rule = models.ForeignKey(
        "campaigns.CampaignRule", related_name="charts", null=True, blank=True, on_delete=models.CASCADE
    )
    row = models.ForeignKey(
        "campaigns.CampaignChartRow", related_name="charts", null=True, blank=True, on_delete=models.CASCADE
    )
    location = models.ForeignKey(
        "campaigns.CampaignLocation", related_name="tables", null=True, blank=True, on_delete=models.CASCADE
    )
    title = models.CharField(max_length=160)
    description = models.TextField(max_length=2000, blank=True, default="")
    dice = models.CharField(max_length=6, choices=[(die, die) for die in CHART_DICE], blank=True, default="")
    note = models.TextField(max_length=2000, blank=True, default="")
    umbrella = models.CharField(max_length=120, blank=True, default="")  # as a rule's: several charts under one name
    battle_roll = models.CharField(max_length=12, choices=BATTLE_ROLL_CHOICES, blank=True, default="")
    order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "campaign_chart"
        ordering = ["order", "id"]

    def __str__(self):
        return f"{self.campaign_id}:{self.title}"

    @property
    def is_owned(self) -> bool:
        """A table belonging to a rule, a result or a location, rather than a chart the player looks up."""
        return self.rule_id is not None or self.row_id is not None or self.location_id is not None


class CampaignChartRow(models.Model):
    """One result on a chart. `result` is what was rolled, as the book writes it ("2", "3-4", "11-15"), so a chart
    whose bands are uneven needs nothing of its own; `name` is the result's short name, blank where it has none."""

    chart = models.ForeignKey(CampaignChart, related_name="rows", on_delete=models.CASCADE)
    result = models.CharField(max_length=40)
    name = models.CharField(max_length=160, blank=True, default="")
    text = models.TextField(max_length=MAX_CHART_ROW_TEXT, blank=True, default="")
    order = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = "campaign_chart_row"
        ordering = ["order", "id"]

    def __str__(self):
        return f"{self.chart_id}:{self.result}"
