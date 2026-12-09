"""The hireling catalogue: hired swords and dramatis personae, each a catalogue kind of its own (the bestiary rewrite,
step 2).

Both carry the same columns (`HirelingProfile`) and the same five link tables: skills, specials, spells, items (with
a quantity: the Ogre keeps both swords; a material where the book makes his weapon of one, and the nickname his kit
gives the item: the Runesmith Journeyman's gromril hammer, weapon materials) and who may hire them (the items rebuild: warband types or groups, each
included or excluded, beside `for_everyone`; `hire_note` keeps the book's sentence, shown and never checked). A
dramatis persona adds how long it stays and what it is paid in; it gains no XP and uses the Hero injury table, which
come from its kind, not from columns. Hiring copies a row onto the warband as a `warbands.Hireling` that keeps no
link back.

The links name the same relations on both kinds (`skill_links`, `special_links`, `spell_links`, `item_links`,
`warband_links`), so serializers, writes, seeding and hiring are written once for both. Each link to a skill,
special, spell or item holds it with RESTRICT, as units' copies do (BUG-16): the catalogue archives an entry a hired
sword still lists instead of deleting it.
"""

from django.db import models

from apps.core.models import CatalogueEntry, version_constraints
from apps.hirelings.fees import no_fee
from apps.items.materials import MAX_MATERIAL, MAX_SHOWN_AS
from apps.warbands.models.hirelings import STAYS
from apps.warbands.models.shared import WrittenStatBlock, stat_constraints
from apps.warbands.models.types import WarbandAccess, access_constraints

CASTERS = (("No", "No"), ("Wizard", "Wizard"), ("Priest", "Priest"))
MAX_KIT_QUANTITY = 20  # of one item in a kit: hiring writes a row per copy


def _owner(model: str, related: str) -> models.ForeignKey:
    """A link's hired sword or dramatis persona: the links go with it."""
    return models.ForeignKey(model, related_name=related, on_delete=models.CASCADE)


def _held(model: str, related: str) -> models.ForeignKey:
    """The skill, special, spell or item a link holds: an entry in use can't be deleted (BUG-16)."""
    return models.ForeignKey(model, related_name=related, on_delete=models.RESTRICT)


class HirelingProfile(WrittenStatBlock, CatalogueEntry):
    """What a hired sword and a dramatis persona both carry.

    `description` is fluff: shown in the catalogue, never copied on hire. `race_label` keeps the source's race text
    (e.g. "Chameleon Skink") whether or not `race` found a match. The hire fee and the upkeep are structured fees
    (fees.py: a kind, gold, dice, resources and a note: "70 + 3D6", "1 Wyrdstone", "Takes a hero's place").
    `grade` is text until the grading plan swaps it for a foreign key. Who may hire: `for_everyone` (minus the
    excluded lines) or the lines it names (`warband_links`), `hire_note` the book's sentence.
    """

    name = models.CharField(max_length=160)
    description = models.TextField(max_length=4000, blank=True, default="")
    armour_save = models.SmallIntegerField(null=True, blank=True)
    large = models.BooleanField(default=False)
    caster = models.CharField(max_length=20, default="No", choices=CASTERS)
    # how many spells he picks at hire (William, 26 Nov 2026: the Warlock's two random spells); null: the usual one
    # for a Wizard or Priest who knows none (units/services/hire.py)
    spell_picks = models.PositiveSmallIntegerField(null=True, blank=True)
    # the lores he casts from, by name, which a hire's spell picker offers first (William, 27 Nov 2026, of the Dark
    # Maiden's Spells of Wrath: his lore, not spells he knows)
    available_spell_types = models.JSONField(default=list, blank=True)
    race_label = models.CharField(max_length=60, blank=True, default="")
    hire_fee = models.JSONField(default=no_fee)
    upkeep_fee = models.JSONField(default=no_fee)
    rating = models.PositiveIntegerField(null=True, blank=True)
    available_skill_types = models.JSONField(default=list, blank=True)
    grade = models.CharField(max_length=20, blank=True, default="")
    for_everyone = models.BooleanField(default=True)
    hire_note = models.TextField(max_length=2000, blank=True, default="")
    # he takes one of the heroes' places whatever his fee (William, 8 Dec 2026: Mutiny in Marienburg's priests and the
    # Annual's wizards pay gold yet count as heroes): the heroes' cap counts him, the hired swords' doesn't, and a hire
    # may let a hero go, as a fee of kind replaces_hero does (units/kinds.py)
    hero_place = models.BooleanField(default=False)
    starting_xp = models.PositiveSmallIntegerField(default=0)  # what a hire of his starts with (a priest's 12)

    class Meta:
        abstract = True


def profile_constraints(prefix: str) -> list[models.BaseConstraint]:
    """The stat ranges, one version per book entry in a campaign, and one entry per name in each setting of the book and a
    campaign (NULLs not distinct, as the seeders upsert: BUG-17)."""
    return [
        *stat_constraints(prefix),
        *version_constraints(prefix),
        models.UniqueConstraint(
            fields=["campaign", "campaign_type", "name"], name=f"{prefix}_unique_name", nulls_distinct=False
        ),
    ]


class HiredSword(HirelingProfile):
    campaign = models.ForeignKey(  # null: the book
        "campaigns.Campaign", related_name="hired_swords", null=True, blank=True, on_delete=models.CASCADE
    )
    campaign_type = (
        models.ForeignKey(  # its setting, which holds its grade (grading phase 1); null counts as Mordheim's
            "campaigns.CampaignType", related_name="hired_swords", null=True, blank=True, on_delete=models.RESTRICT
        )
    )
    race = models.ForeignKey(  # RESTRICT, as units hold theirs (BUG-130)
        "races.Race", related_name="hired_swords", null=True, blank=True, on_delete=models.RESTRICT
    )

    class Meta:
        db_table = "hired_sword"
        ordering = ["name"]
        constraints = profile_constraints("hired_sword")

    def __str__(self):
        return f"{self.name} (hired sword)"


class DramatisPersona(HirelingProfile):
    """A unique character found after a battle: `stays` for good or for one battle; `payment_note` says what else he
    is paid in beside his fees (a summoning, a favour)."""

    campaign = models.ForeignKey(  # null: the book
        "campaigns.Campaign", related_name="dramatis_personae", null=True, blank=True, on_delete=models.CASCADE
    )
    campaign_type = (
        models.ForeignKey(  # its setting, which holds its grade (grading phase 1); null counts as Mordheim's
            "campaigns.CampaignType", related_name="dramatis_personae", null=True, blank=True, on_delete=models.RESTRICT
        )
    )
    race = models.ForeignKey(  # RESTRICT, as units hold theirs (BUG-130)
        "races.Race", related_name="dramatis_personae", null=True, blank=True, on_delete=models.RESTRICT
    )
    stays = models.CharField(max_length=20, choices=STAYS, default="always")
    payment_note = models.CharField(max_length=200, blank=True, default="")

    class Meta:
        db_table = "dramatis_persona"
        ordering = ["name"]
        verbose_name_plural = "dramatis personae"
        constraints = profile_constraints("dramatis_persona")

    def __str__(self):
        return f"{self.name} (dramatis persona)"


class Link(models.Model):
    """A link row: its hired sword or dramatis persona, and what it links."""

    class Meta:
        abstract = True

    def __str__(self):
        ids = (getattr(self, field.attname) for field in self._meta.concrete_fields if field.is_relation)
        return ":".join(map(str, ids))  # "<hired sword id>:<skill id>"


class ItemLink(Link):
    quantity = models.PositiveIntegerField(default=1)  # the Ogre's two swords are one link of 2
    # What the book makes his weapon of (apps/items/materials.py; blank: plain): the Runesmith Journeyman's hammer
    # is gromril. Hiring copies it onto the owned row, which carries the same column.
    material = models.CharField(max_length=MAX_MATERIAL, blank=True, default="")
    # The name this kit gives the item, as a warband template's list line does (`TemplateListItem.shown_as`: the
    # Militant Mootlanders' list calls our Helmet a "Cooking pot"), kept through a catalogue write. Blank: its own name
    shown_as = models.CharField(max_length=MAX_SHOWN_AS, blank=True, default="")

    class Meta:
        abstract = True


class HiredSwordSkill(Link):
    hired_sword = _owner("HiredSword", "skill_links")
    skill = _held("skills.Skill", "hired_sword_skills")

    class Meta:
        db_table = "hired_sword_skill"


class HiredSwordSpecial(Link):
    hired_sword = _owner("HiredSword", "special_links")
    special = _held("special.Special", "hired_sword_specials")

    class Meta:
        db_table = "hired_sword_special"


class HiredSwordSpell(Link):
    hired_sword = _owner("HiredSword", "spell_links")
    spell = _held("spells.Spell", "hired_sword_spells")

    class Meta:
        db_table = "hired_sword_spell"


class HiredSwordItem(ItemLink):
    hired_sword = _owner("HiredSword", "item_links")
    item = _held("items.Item", "hired_sword_items")

    class Meta:
        db_table = "hired_sword_item"
        constraints = [models.UniqueConstraint(fields=["hired_sword", "item"], name="hired_sword_item_once")]


class HiredSwordWarband(WarbandAccess):
    """Who may (or may not) hire the hired sword: a warband type or group."""

    hired_sword = _owner("HiredSword", "warband_links")

    class Meta:
        db_table = "hired_sword_warband"
        ordering = ["id"]
        constraints = access_constraints("hired_sword_warband")

    def __str__(self):
        return f"{self.hired_sword_id}:{self.warband_type_id or self.warband_group_id}"


class DramatisPersonaSkill(Link):
    dramatis_persona = _owner("DramatisPersona", "skill_links")
    skill = _held("skills.Skill", "dramatis_persona_skills")

    class Meta:
        db_table = "dramatis_persona_skill"


class DramatisPersonaSpecial(Link):
    dramatis_persona = _owner("DramatisPersona", "special_links")
    special = _held("special.Special", "dramatis_persona_specials")

    class Meta:
        db_table = "dramatis_persona_special"


class DramatisPersonaSpell(Link):
    dramatis_persona = _owner("DramatisPersona", "spell_links")
    spell = _held("spells.Spell", "dramatis_persona_spells")

    class Meta:
        db_table = "dramatis_persona_spell"


class DramatisPersonaItem(ItemLink):
    dramatis_persona = _owner("DramatisPersona", "item_links")
    item = _held("items.Item", "dramatis_persona_items")

    class Meta:
        db_table = "dramatis_persona_item"
        constraints = [models.UniqueConstraint(fields=["dramatis_persona", "item"], name="dramatis_persona_item_once")]


class DramatisPersonaWarband(WarbandAccess):
    """Who may (or may not) hire the dramatis persona: a warband type or group."""

    dramatis_persona = _owner("DramatisPersona", "warband_links")

    class Meta:
        db_table = "dramatis_persona_warband"
        ordering = ["id"]
        constraints = access_constraints("dramatis_persona_warband")

    def __str__(self):
        return f"{self.dramatis_persona_id}:{self.warband_type_id or self.warband_group_id}"
