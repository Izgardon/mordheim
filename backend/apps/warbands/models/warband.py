from typing import Any

from django.conf import settings
from django.core.validators import RegexValidator
from django.db import models

from apps.core.share_codes import SHARE_CODE_LENGTH
from apps.items.materials import MAX_MATERIAL, MAX_SHOWN_AS
from apps.warbands.heraldry import MAX_HERALDRY, Banner, Sigil

DEFAULT_DICE_COLOR = "#2e8555"
HEX_COLOR_REGEX = r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$"
HEX_COLOR_VALIDATOR = RegexValidator(
    regex=HEX_COLOR_REGEX,
    message="Dice color must be a valid hex color (e.g. #2e8555).",
)


class LiveWarbands(models.Manager["Warband"]):
    """Warbands not deleted: every list, count and lookup reads these (William, 1 Jan 2027: a deleted warband is
    "kept but hidden for history"). A battle, kill, bounty or log row still reaches a deleted one through its
    foreign key, which reads `all_objects`."""

    def get_queryset(self) -> "models.QuerySet[Warband]":
        return super().get_queryset().filter(deleted_at__isnull=True)


class Warband(models.Model):
    campaign = models.ForeignKey("campaigns.Campaign", related_name="warbands", on_delete=models.CASCADE)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, related_name="warbands", on_delete=models.CASCADE)
    name = models.CharField(max_length=120)
    # what it is (grading phase 1): required when a warband is raised, and the types it also counts as, for custom
    # warbands and house rules; the free-text faction it replaced was mapped onto types by name
    warband_type = models.ForeignKey(
        "WarbandType", related_name="warbands", null=True, blank=True, on_delete=models.RESTRICT
    )
    counts_as: models.ManyToManyField = models.ManyToManyField(
        "WarbandType", related_name="counted_by", blank=True, db_table="warband_counts_as"
    )
    dice_color = models.CharField(
        max_length=9,
        default=DEFAULT_DICE_COLOR,
        validators=[HEX_COLOR_VALIDATOR],
    )
    # its heraldry (apps/warbands/heraldry.py): its banner's shape (blank: none raised yet) and the sigil on it, on a
    # field of its dice colour, the sigil in its own colour (blank: bone)
    banner = models.CharField(max_length=MAX_HERALDRY, choices=Banner.choices, blank=True, default="")
    sigil = models.CharField(max_length=MAX_HERALDRY, choices=Sigil.choices, blank=True, default="")
    sigil_color = models.CharField(max_length=9, blank=True, default="", validators=[HEX_COLOR_VALIDATOR])
    wins = models.PositiveSmallIntegerField(null=True, blank=True)
    losses = models.PositiveSmallIntegerField(null=True, blank=True)
    backstory = models.TextField(max_length=5000, null=True, blank=True)
    warband_link = models.URLField(max_length=500, null=True, blank=True)
    max_units = models.PositiveSmallIntegerField(default=15)  # warband size: warn only (decision 12)
    # its template's variant (the templates plan, phase 2): its type's preset, else picked when raising; blank: none
    template_variant = models.CharField(max_length=40, blank=True, default="")
    # the plot it follows (apps/plots), one of its campaign's, picked when it is raised and changed freely after
    # (William: "editable for free"): null while it follows none, and never one the campaign doesn't play with
    plot = models.ForeignKey("plots.Plot", related_name="warbands", null=True, blank=True, on_delete=models.RESTRICT)
    # its campaign point total, typed by the player: nothing here adds to it or takes from it (William: "we dont
    # need to manage cp or add to it or minus it, let the player do that"). Its plot's ladder is read off it
    campaign_points = models.PositiveSmallIntegerField(default=0)
    show_loadout_on_mobile = models.BooleanField(default=False)
    # The sum of the ledger, changed only by services/ledger.py in the same transaction as each row (decision 4).
    gold = models.BigIntegerField(default=0, db_default=0)
    # a workshop's warband (apps/workshop), set when it is made and never changed: a player may hold many in his
    # workshop, one in a campaign (the unique constraint reads it), and only a workshop's has a code, a list or a delete
    in_workshop = models.BooleanField(default=False)
    # its code, which anyone signed in copies it by; null for a campaign's warband
    share_code = models.CharField(max_length=SHARE_CODE_LENGTH, unique=True, null=True, blank=True)
    # the warband list it reads in its workshop (raised from it, or copied with it): a workshop holds many lists, so
    # its type alone can't say which; null in a campaign, where its type's template serves it
    template = models.ForeignKey(
        "warband_templates.WarbandTemplate", related_name="+", null=True, blank=True, on_delete=models.SET_NULL
    )
    # a workshop warband made with no list (William, 26 Nov 2026): it reads no list at all, whatever its type, and
    # every unit is made by hand; set when it is made and never changed
    no_list = models.BooleanField(default=False)
    # deleted by its player: hidden and unreadable, kept for the history that names it (a campaign's battles, kills,
    # bounties and log; William, 1 Jan 2027); a workshop one's code is no longer found, and copies made stay
    deleted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    items: models.ManyToManyField = models.ManyToManyField(
        "items.Item",
        through="WarbandItem",
        related_name="warbands",
        blank=True,
    )

    all_objects = models.Manager()
    objects = LiveWarbands()

    class Meta:
        db_table = "warband"
        default_manager_name = "objects"  # lists, counts and lookups read live warbands
        base_manager_name = "all_objects"  # a foreign key reaches a deleted warband: history keeps it
        constraints = [
            # one live warband per player in a campaign; one he deleted leaves room for the next
            models.UniqueConstraint(
                fields=["campaign", "user"],
                condition=models.Q(in_workshop=False, deleted_at__isnull=True),
                name="unique_campaign_warband",
            ),
            models.CheckConstraint(
                check=models.Q(in_workshop=True)
                | models.Q(share_code__isnull=True, template__isnull=True, no_list=False),
                name="warband_workshop_fields",
            ),
            # a warband with no list names none
            models.CheckConstraint(
                check=models.Q(no_list=False) | models.Q(template__isnull=True), name="warband_no_list_names_none"
            ),
        ]

    def __str__(self):
        return f"{self.name} ({self.campaign_id}:{self.user_id})"

    def save(self, *args: Any, **kwargs: Any) -> None:
        """Saving a loaded warband never writes `gold`: a balance read earlier may be stale (the ledger changes it
        in the database). Name `gold` in `update_fields` to write it on purpose."""
        if not self._state.adding and kwargs.get("update_fields") is None:
            kwargs["update_fields"] = [
                field.name for field in self._meta.concrete_fields if not field.primary_key and field.name != "gold"
            ]
        super().save(*args, **kwargs)


class WarbandItem(models.Model):
    """Copies of an item in a warband's stash at one cost: one row per item and cost (BUG-117)."""

    warband = models.ForeignKey(Warband, related_name="warband_items", on_delete=models.CASCADE)
    item = models.ForeignKey("items.Item", related_name="warband_items", on_delete=models.RESTRICT)
    cost = models.PositiveIntegerField(null=True, blank=True)
    # What the weapon is made of (apps/items/materials.py; blank: plain): a Gromril Sword is its own row
    material = models.CharField(max_length=MAX_MATERIAL, blank=True, default="")
    # The name it was given (the list that armed him calls our Dagger a "Jambiya"); blank: its own name
    shown_as = models.CharField(max_length=MAX_SHOWN_AS, blank=True, default="")
    quantity = models.PositiveIntegerField(default=1)

    class Meta:
        db_table = "warband_items"
        constraints = [
            # an unknown cost (NULL) is one cost too: copies whose cost isn't known share a row
            models.UniqueConstraint(
                fields=["warband", "item", "cost", "material"],
                name="unique_warband_item_cost",
                nulls_distinct=False,
            )
        ]

    def __str__(self):
        return f"{self.warband_id}:{self.item_id} x{self.quantity}"


class WarbandLog(models.Model):
    warband = models.ForeignKey(Warband, related_name="logs", on_delete=models.CASCADE)
    parent = models.ForeignKey("self", null=True, blank=True, related_name="children", on_delete=models.CASCADE)
    feature = models.CharField(max_length=80)
    entry_type = models.CharField(max_length=80, db_column="type")
    payload = models.JSONField(db_column="json")
    created_at = models.DateTimeField(auto_now_add=True)
    # an aftermath line written as its roll locked in, then undone (William, 29 Nov 2026: "keep and mark undone")
    undone_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "warband_log"
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["warband", "-created_at", "-id"], name="warband_log_recent_idx")]

    def __str__(self):
        return f"{self.warband_id}:{self.feature}:{self.entry_type}"


class WarbandResource(models.Model):
    """A counter (wyrdstone shards, treasure, ...). Every warband has one default resource (`is_default`): named as
    its campaign's settings name it (`default_resource_name`), listed first, never deleted and renamed only by the
    campaign; a Wyrdstone fee pays from it (apps/hirelings/fees.py). Campaign points are not a counter: they are a
    number the player types on the warband (`Warband.campaign_points`)."""

    warband = models.ForeignKey(Warband, related_name="resources", on_delete=models.CASCADE)
    name = models.CharField(max_length=120)
    amount = models.IntegerField(default=0)
    is_default = models.BooleanField(default=False)
    # one of the counters its campaign's preset gives every warband (Marienburg's Wyrdstone beside its Treasure):
    # never deleted or renamed while the campaign plays that preset (apps/campaign_presets/services/resources.py)
    fixed = models.BooleanField(default=False)

    class Meta:
        db_table = "warband_resources"
        ordering = ("-is_default", "id")
        constraints = [
            models.UniqueConstraint(fields=["warband", "name"], name="unique_warband_resource"),
            models.UniqueConstraint(
                fields=["warband"], condition=models.Q(is_default=True), name="one_default_resource_per_warband"
            ),
        ]

    def __str__(self):
        return f"{self.warband_id}:{self.name}"


MAX_RULE_TEXT = 8000  # mordheimer's longest warband rule, the Forest Goblins' Animosity, is 6,720 characters


class WarbandRule(models.Model):
    """One of the warband's own rules (William, 3 Nov 2026: "an area of title+description entries so we can pill-ify
    them for quick access"): its title is the pill, its description what the pill opens. The warband's editors add,
    edit and delete them; a template's rules are copied in when a warband is raised from it (the templates plan),
    and edited freely after.

    A rule the server owns instead carries `from_plot`, the plot it was written from, and `plot_achievement`, the
    rung the warband's total has reached (services/plot_rules.py): only earned plot points are rules here (William,
    20 Nov 2026; the plan itself is the plot's own page). It is rewritten whenever the plot or the total changes, so
    an edit to one is lost; a rule with no `from_plot` is the player's and is never touched."""

    warband = models.ForeignKey(Warband, related_name="rules", on_delete=models.CASCADE)
    title = models.CharField(max_length=160)
    description = models.TextField(max_length=MAX_RULE_TEXT, blank=True, default="")
    from_plot = models.ForeignKey(
        "plots.Plot", related_name="warband_rules", null=True, blank=True, on_delete=models.CASCADE
    )
    plot_achievement = models.ForeignKey(
        "plots.PlotAchievement", related_name="warband_rules", null=True, blank=True, on_delete=models.CASCADE
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "warband_rule"
        ordering = ("id",)

    def __str__(self):
        return f"{self.warband_id}:{self.title}"


class LedgerAction(models.TextChoices):
    """What a ledger row records: one vocabulary for hand-entered and automatic rows (decision 4)."""

    BUY = "Buy"
    SELL = "Sell"
    RECRUIT = "Recruit"
    HIRE = "Hire"
    UPKEEP = "Upkeep"
    REWARD = "Reward"
    EXPLORATION = "Exploration"
    TRADE = "Trade"
    ADJUSTMENT = "Adjustment"
    STARTING_GOLD = "Starting gold"
    BOUNTY = "Bounty"  # a bounty paid (by its poster) or collected (by its claimant)
    GROUP = "Group"  # a header the rows of one batch nest under; it moves no gold

    @property
    def is_expense(self) -> bool:
        """The action always spends gold: its rows are stored negative."""
        return self in EXPENSE_ACTIONS

    @property
    def is_signed(self) -> bool:
        """Gold may go either way (a trade sent or received, an adjustment up or down): the amount carries its sign."""
        return self in SIGNED_ACTIONS


EXPENSE_ACTIONS = frozenset({LedgerAction.BUY, LedgerAction.RECRUIT, LedgerAction.HIRE, LedgerAction.UPKEEP})
SIGNED_ACTIONS = frozenset({LedgerAction.TRADE, LedgerAction.ADJUSTMENT, LedgerAction.BOUNTY})


class WarbandTrade(models.Model):
    warband = models.ForeignKey(Warband, related_name="trades", on_delete=models.CASCADE)
    parent = models.ForeignKey("self", null=True, blank=True, related_name="children", on_delete=models.CASCADE)
    action = models.CharField(max_length=120, choices=LedgerAction.choices)
    description = models.CharField(max_length=500)
    price = models.IntegerField(default=0)
    notes = models.TextField(max_length=2000, blank=True, default="")
    # who entered a row by hand (decision 6); None for automatic rows and rows from before pass 2
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, related_name="+", on_delete=models.SET_NULL
    )
    # the row an adjustment corrects (decision 5): history is append-only, so mistakes are corrected, not edited
    corrects = models.ForeignKey("self", null=True, blank=True, related_name="corrections", on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "warband_trades"
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["warband", "-created_at", "-id"], name="warband_trades_recent_idx")]

    def __str__(self):
        return f"{self.warband_id}:{self.action}"
