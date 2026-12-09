from django.db import models

from apps.hirelings.fees import no_fee
from apps.items.materials import MAX_MATERIAL, MAX_SHOWN_AS

from .shared import PendingPicks, RosterUnit, stat_constraints
from .warband import Warband

HIRELING_KINDS = (("hired_sword", "Hired sword"), ("dramatis_persona", "Dramatis persona"))
INJURY_TABLES = (("henchman", "Henchman"), ("hero", "Hero"))  # a d6, or the campaign's hero death roll
STAYS = (("always", "Always"), ("one_battle", "One battle"))


class Hireling(RosterUnit, PendingPicks):
    """A hired sword or a dramatis persona in a warband: a copy of what it was hired as (or typed by hand) that keeps
    no link to the catalogue. `injury_table` is the hired sword's henchman d6 or the dramatis persona's hero table,
    and a house rule may change it; `stays` and `payment_note` come from a dramatis persona."""

    warband = models.ForeignKey(Warband, related_name="hirelings", on_delete=models.CASCADE)
    race = models.ForeignKey(
        "races.Race",
        related_name="hirelings",
        on_delete=models.RESTRICT,  # a race in use can't be deleted (BUG-130)
        null=True,
        blank=True,
    )
    kind = models.CharField(max_length=20, choices=HIRELING_KINDS, default="hired_sword")
    # the fees it was hired for and is kept for (structured fees: apps/hirelings/fees.py), as its catalogue entry's
    # or typed by hand; `price` is the gold its hire cost
    hire_fee = models.JSONField(default=no_fee)
    upkeep_fee = models.JSONField(default=no_fee)
    hero_place = models.BooleanField(default=False)  # his entry's: in a hero's place whatever his fee (units/kinds.py)
    caster = models.CharField(
        max_length=20,
        default="No",
        choices=(
            ("No", "No"),
            ("Wizard", "Wizard"),
            ("Priest", "Priest"),
        ),
    )
    available_skills = models.JSONField(default=dict, blank=True)
    available_spell_types = models.JSONField(default=list, blank=True)  # the spell lores he casts from, by name
    no_level_ups = models.BooleanField(default=False)
    rating = models.PositiveIntegerField(default=0)
    blood_pacted = models.BooleanField(default=False)
    injury_table = models.CharField(max_length=20, choices=INJURY_TABLES, default="henchman")
    stays = models.CharField(max_length=20, choices=STAYS, default="always")
    payment_note = models.CharField(max_length=200, blank=True, default="")

    items: models.ManyToManyField = models.ManyToManyField(
        "items.Item",
        through="HirelingItem",
        related_name="hirelings",
        blank=True,
    )
    skills: models.ManyToManyField = models.ManyToManyField(
        "skills.Skill",
        through="HirelingSkill",
        related_name="hirelings",
        blank=True,
    )
    spells: models.ManyToManyField = models.ManyToManyField(
        "spells.Spell",
        through="HirelingSpell",
        related_name="hirelings",
        blank=True,
    )
    specials: models.ManyToManyField = models.ManyToManyField(
        "special.Special",
        through="HirelingSpecial",
        related_name="hirelings",
        blank=True,
    )

    class Meta:
        db_table = "hireling"
        constraints = stat_constraints("hireling")

    def __str__(self):
        return f"{self.name} ({self.warband_id})"


class HirelingItem(models.Model):
    hireling = models.ForeignKey(Hireling, related_name="hireling_items", on_delete=models.CASCADE)
    item = models.ForeignKey("items.Item", related_name="hireling_items", on_delete=models.RESTRICT)
    cost = models.PositiveIntegerField(null=True, blank=True)
    companion = models.BooleanField(default=False)  # a mount or pet switched on for it (units/companions.py)
    # What the weapon is made of (apps/items/materials.py; blank: plain): the copy's own, never the item's
    material = models.CharField(max_length=MAX_MATERIAL, blank=True, default="")
    # The name it was given (the list that armed him calls our Dagger a "Jambiya"); blank: its own name
    shown_as = models.CharField(max_length=MAX_SHOWN_AS, blank=True, default="")

    class Meta:
        db_table = "hireling_item"

    def __str__(self):
        return f"{self.hireling_id}:{self.item_id}"


class HirelingSkill(models.Model):
    hireling = models.ForeignKey(Hireling, related_name="hireling_skills", on_delete=models.CASCADE)
    skill = models.ForeignKey("skills.Skill", related_name="hireling_skills", on_delete=models.RESTRICT)

    class Meta:
        db_table = "hireling_skill"

    def __str__(self):
        return f"{self.hireling_id}:{self.skill_id}"


class HirelingSpecial(models.Model):
    hireling = models.ForeignKey(Hireling, related_name="hireling_specials", on_delete=models.CASCADE)
    special = models.ForeignKey("special.Special", related_name="hireling_specials", on_delete=models.RESTRICT)

    class Meta:
        db_table = "hireling_special"

    def __str__(self):
        return f"{self.hireling_id}:{self.special_id}"


class HirelingSpell(models.Model):
    hireling = models.ForeignKey(Hireling, related_name="hireling_spells", on_delete=models.CASCADE)
    spell = models.ForeignKey("spells.Spell", related_name="hireling_spells", on_delete=models.RESTRICT)
    # the advance flow: a spell rolled again that he knows already gets 1 easier for him (-1 each time)
    dc_change = models.SmallIntegerField(default=0)

    class Meta:
        db_table = "hireling_spell"

    def __str__(self):
        return f"{self.hireling_id}:{self.spell_id}"
