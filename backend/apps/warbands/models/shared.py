from typing import TYPE_CHECKING, Any

from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import QuerySet

if TYPE_CHECKING:
    from .warband import Warband


def on_roster[RowsT: QuerySet[Any]](rows: RowsT) -> RowsT:
    """The units (or henchmen) a warband's roster shows: alive and not dismissed.

    Dead and dismissed units stay in the database as records (decision 4): their kills still count in
    kill history and the campaign's top killers, but every roster, battle and cap ignores them.
    """
    kept: RowsT = rows.filter(dead=False, dismissed_at__isnull=True)
    return kept


def fallen[RowsT: QuerySet[Any]](rows: RowsT) -> RowsT:
    """The units (or henchmen) the Hall of the Fallen remembers: dead, and not dismissed (a dismissed one has left)."""
    kept: RowsT = rows.filter(dead=True, dismissed_at__isnull=True)
    return kept


def not_dismissed[RowsT: QuerySet[Any]](rows: RowsT) -> RowsT:
    """The units (or henchmen) still in the warband, dead ones included: a dismissed unit has left it."""
    kept: RowsT = rows.filter(dismissed_at__isnull=True)
    return kept


STAT_FIELDS = [
    "movement",
    "weapon_skill",
    "ballistic_skill",
    "strength",
    "toughness",
    "wounds",
    "initiative",
    "attacks",
    "leadership",
]

STAT_VALIDATORS = [MinValueValidator(0), MaxValueValidator(10)]


def stat_constraints(prefix):
    return [
        models.CheckConstraint(
            check=models.Q(**{f"{field}__gte": 0, f"{field}__lte": 10}),
            name=f"{prefix}_{field}_range",
        )
        for field in STAT_FIELDS
    ]


class StatBlock(models.Model):
    movement = models.PositiveSmallIntegerField(validators=STAT_VALIDATORS, default=0)
    weapon_skill = models.PositiveSmallIntegerField(validators=STAT_VALIDATORS, default=0)
    ballistic_skill = models.PositiveSmallIntegerField(validators=STAT_VALIDATORS, default=0)
    strength = models.PositiveSmallIntegerField(validators=STAT_VALIDATORS, default=0)
    toughness = models.PositiveSmallIntegerField(validators=STAT_VALIDATORS, default=0)
    wounds = models.PositiveSmallIntegerField(validators=STAT_VALIDATORS, default=0)
    initiative = models.PositiveSmallIntegerField(validators=STAT_VALIDATORS, default=0)
    attacks = models.PositiveSmallIntegerField(validators=STAT_VALIDATORS, default=0)
    leadership = models.PositiveSmallIntegerField(validators=STAT_VALIDATORS, default=0)

    class Meta:
        abstract = True


def _stat() -> models.PositiveSmallIntegerField:
    return models.PositiveSmallIntegerField(validators=STAT_VALIDATORS, default=0, null=True, blank=True)


class WrittenStatBlock(StatBlock):
    """A profile whose stats may be written as the books print them ("1(2)", "2D6", "-"): units, hired swords and
    bestiary entries (races hold maximums, always numbers). A stat's number is null when its written value has none;
    `written_stats` holds, by field, what follows the number ("(2)") or the whole text without one ("D6")
    (apps/warbands/utils/stats.py)."""

    movement = _stat()
    weapon_skill = _stat()
    ballistic_skill = _stat()
    strength = _stat()
    toughness = _stat()
    wounds = _stat()
    initiative = _stat()
    attacks = _stat()
    leadership = _stat()
    written_stats = models.JSONField(default=dict, blank=True)

    class Meta:
        abstract = True


class RosterUnit(WrittenStatBlock):
    """The fields every roster unit shares: heroes, henchmen groups and hired swords (one table per kind).

    The `warband` and `race` foreign keys and the loadout links stay on each kind's model because their
    related names differ; kind-only fields stay there too. See apps/warbands/units/kinds.py.
    """

    name = models.CharField(max_length=120, default="")
    unit_type = models.CharField(max_length=80, db_column="type", default="")
    price = models.PositiveIntegerField(default=0)
    xp = models.DecimalField(max_digits=6, decimal_places=1, default=0)
    # The most XP the unit has had: level-ups are awarded only for thresholds above it (decision 5, BUG-27).
    xp_high_water = models.DecimalField(max_digits=6, decimal_places=1, default=0)
    level_up = models.PositiveSmallIntegerField(default=0)
    level_up_history = models.JSONField(default=list, blank=True)
    deeds = models.TextField(max_length=2000, null=True, blank=True)
    # The player's own notes, shown beside the profile on the open card (William, 8 Nov 2026)
    notes = models.TextField(max_length=2000, blank=True, default="")
    armour_save = models.SmallIntegerField(null=True, blank=True)
    large = models.BooleanField(default=False)
    half_rate = models.BooleanField(default=False)
    dead = models.BooleanField(default=False)
    # When he died and the battle whose post battle rolled it (null: set dead by hand), for the Hall of the Fallen;
    # set and cleared with `dead` by units/death.py
    died_at = models.DateTimeField(null=True, blank=True)
    died_in = models.ForeignKey("battles.Battle", related_name="+", on_delete=models.SET_NULL, null=True, blank=True)
    dismissed_at = models.DateTimeField(null=True, blank=True)  # dismissed units are kept as records
    # Missing games: out for this many of the warband's battles (each one it finalises counts one), then back on its
    # own. A missing unit stays on the roster and counts towards warband size, but not the rating or upkeep.
    missing_games = models.PositiveSmallIntegerField(default=0)
    missing_reason = models.CharField(max_length=120, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    if TYPE_CHECKING:  # declared by each kind's model
        warband: Warband
        warband_id: int
        race_id: int | None

    class Meta:
        abstract = True


MAX_PENDING_PICKS = 20  # of one list, as the Edit form may set them


class PendingPicks(models.Model):
    """Skills, spells and specials an advance gave that the player picks later, from the unit's card ("1 skill to
    choose"): heroes and hired swords (the kind's `pick_advances`). A Skill, Spell or Special advance adds one
    (units/services/level_up.py); picking one, or the Edit form, sets the count with the unit's PATCH."""

    pending_skills = models.PositiveSmallIntegerField(default=0)
    pending_spells = models.PositiveSmallIntegerField(default=0)
    pending_specials = models.PositiveSmallIntegerField(default=0)

    class Meta:
        abstract = True
