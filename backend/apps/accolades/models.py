"""A unit's accolade (William, 3 Dec 2026; rules.py holds what each one is).

One row per award: the unit (a hero, a henchman with his group, or a hired sword or dramatis persona), keyed as
battle_kill's killer, SET_NULL with his name as it was; the code; the battle it was earned at; for a battle
accolade the pivotal moment it rides on (the two are rebuilt together, so the row goes with its moment); and when.

`key` is what makes a repeat its own: a battle accolade's battle ("battle:31"), or a campaign accolade's enemy
("enemy:hero:9"), bounty ("bounty:4") or run ("run:2"), blank for one earned once. One row per unit, code and key
(`unit_key` is "hero:12", "henchman:88" or "hireling:5"), so a check that finds an award again writes nothing.
`replaced` marks a Seasoned that Veteran has since taken the place of: kept for the chronicle, shown nowhere else.
"""

from django.db import models
from django.db.models import Q
from django.utils import timezone

HERO, HENCHMAN, HIRELING = "hero", "henchman", "hireling"
UNIT_KINDS = (HERO, HENCHMAN, HIRELING)


def _unit(model: str) -> "models.ForeignKey":
    return models.ForeignKey(model, related_name="accolades", on_delete=models.SET_NULL, null=True, blank=True)


class UnitAccolade(models.Model):
    campaign = models.ForeignKey("campaigns.Campaign", related_name="accolades", on_delete=models.CASCADE)
    warband = models.ForeignKey("warbands.Warband", related_name="accolades", on_delete=models.CASCADE)
    unit_kind = models.CharField(max_length=10, choices=[(kind, kind) for kind in UNIT_KINDS])
    unit_key = models.CharField(max_length=40)
    hero = _unit("warbands.Hero")
    henchman = _unit("warbands.Henchman")
    group = _unit("warbands.HenchmenGroup")
    hireling = _unit("warbands.Hireling")
    unit_name = models.CharField(max_length=120, blank=True)
    code = models.CharField(max_length=32)
    key = models.CharField(max_length=64, blank=True, default="")
    battle = models.ForeignKey(
        "battles.Battle", related_name="accolades", on_delete=models.SET_NULL, null=True, blank=True
    )
    moment = models.ForeignKey(
        "campaigns.PivotalMoment", related_name="accolades", on_delete=models.CASCADE, null=True, blank=True
    )
    replaced = models.BooleanField(default=False)
    earned_at = models.DateTimeField(default=timezone.now)

    class Meta:
        db_table = "unit_accolade"
        indexes = [models.Index(fields=["campaign", "earned_at"], name="unit_accolade_camp_earned_idx")]
        constraints = [
            models.UniqueConstraint(fields=["unit_key", "code", "key"], name="unit_accolade_once"),
            models.CheckConstraint(
                check=Q(unit_kind=HERO, henchman__isnull=True, group__isnull=True, hireling__isnull=True)
                | Q(unit_kind=HENCHMAN, hero__isnull=True, hireling__isnull=True)
                | Q(unit_kind=HIRELING, hero__isnull=True, henchman__isnull=True, group__isnull=True),
                name="unit_accolade_unit_keys",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.unit_key}:{self.code}:{self.key}"
