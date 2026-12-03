"""Characterisation: the wire shape of every roster unit response, per kind (pass 1).

Each response is normalised to its keys and JSON value types (ids, names and timestamps
dropped), so the shared serializers in PR B must reproduce today's payloads key for key,
including today's inconsistencies (no `dead` in the hero summary, no `kills` in the
hired-sword summary, no `race`/`deeds` in any summary).
"""

from decimal import Decimal
from typing import Any

from apps.hirelings.fees import make_fee

from .roster_support import HENCHMEN, HERO, HIRELING, KINDS, Kind, RosterTestCase, make_unit, unit_url


def shape(value: Any) -> Any:
    """Keys and JSON types of a decoded response: lists keep the shape of their first entry."""
    if isinstance(value, dict):
        return {key: shape(item) for key, item in value.items()}
    if isinstance(value, list):
        return [shape(value[0])] if value else []
    if value is None:
        return None
    return type(value).__name__


STATS: dict[str, Any] = dict.fromkeys(
    (
        "movement",
        "weapon_skill",
        "ballistic_skill",
        "strength",
        "toughness",
        "wounds",
        "initiative",
        "attacks",
        "leadership",
        "armour_save",
    ),
    "int",
)
RACE = {"name": "str", **{field: "int" for field in STATS if field != "armour_save"}}
STATS["written_stats"] = {}  # a written stat's text by field ("1(2)", "D6"): none here
IDENTITY = {
    "id": "int",
    "warband_id": "int",
    "name": "str",
    "unit_type": "str",
    "race_id": "int",
    "race_name": "str",
    "price": "int",
    "xp": "float",
    "level_up": "int",
}
ITEM_SUMMARY = {
    "id": "int",
    "name": "str",
    "type": "str",
    "cost": "int",
    "row_id": "int",
    "companion": "bool",
    "material": "str",  # weapon materials: what this copy is made of ("" plain), the name it was given, and what
    "shown_as": "str",  # it is called
    "material_name": "str",
    "beast_kind": None,
}
ITEM_DETAIL = {
    "id": "int",
    "campaign_id": None,
    "name": "str",
    "variant": "str",
    "type": "str",
    "subtype": "str",
    "single_use": "bool",
    "strength": "str",
    "range": "str",
    "save": "str",
    "save_bonus": None,  # the steps it moves the wearer's save, for its subtitle (William, 25 Nov 2026)
    "statblock": None,
    "row_id": "int",  # the bestiary rewrite step 4: this copy, its companion switch, the beast's kind
    "companion": "bool",
    "material": "str",  # weapon materials: what this copy is made of ("" plain), the name it was given, and what
    "shown_as": "str",  # it is called
    "material_name": "str",
    "beast_kind": None,
    "bestiary_entry": None,  # an Animal item's beast: its profile and specials (William, 22 Nov 2026)
    "rules": [  # with its pre-battle roll (a shared rule's, or the item's own rule's)
        {
            "id": "int",
            "rule_id": "int",
            "shared": "bool",
            "name": "str",
            "summary": "str",
            "text": "str",
            "table": [],
            "prebattle_roll": "str",
            "prebattle_text": "str",
        }
    ],
    "availabilities": [
        {
            "id": "int",
            "setting_id": None,
            "label": "str",
            "cost": "int",
            "dice": None,
            "dice_multiplier": None,
            "cost_note": "str",
            "rarity": None,
            "for_everyone": "bool",
            "warbands": [
                {
                    "warband_type_id": "int",
                    "warband_group_id": None,
                    "name": "str",
                    "source_code": "str",
                    "excluded": "bool",
                }
            ],
            "who_text": "str",
            "note": "str",
        }
    ],
    "cost": "int",
    "current_price": "int",  # decision 11: what Buy again charges
    "suggested_sale_price": "int",  # decision 3
    "sale_price_basis": "str",
}
NAMED = {"id": "int", "name": "str"}
SKILL_DETAIL = {"id": "int", "name": "str", "description": "str"}  # its groups: the campaign's skill groups list
SPECIAL_SUMMARY = {"id": "int", "name": "str", "kind": "str", "category": "str"}  # Boons & Banes, its icon
SPECIAL_DETAIL = {"id": "int", "name": "str", "type": "str", "kind": "str", "category": "str", "description": "str"}
SPELL_SUMMARY = {"id": "int", "name": "str", "dc_change": "int"}  # dc_change: his own, from the advance flow
SPELL_DETAIL = {
    "id": "int",
    "name": "str",
    "type": "str",
    "dc": "str",
    "description": "str",
    "is_prayer": "bool",
    "dc_change": "int",
}
MISSING = {"missing_games": "int", "missing_reason": "str"}  # missing games: how many and why (edit mode)
# gaps: the loadout rows he lacks; a member misses games on his own, a group none (William, 25 Nov 2026)
MEMBER = {"id": "int", "name": "str", "taken_out": "int", "accolades": [], "dead": "bool", **MISSING, "gaps": []}
PICKS = {"pending_skills": "int", "pending_spells": "int", "pending_specials": "int"}  # picks to make later
HIRE_FEE: dict[str, Any] = {
    "kind": "str",
    "gold": "int",
    "dice": None,
    "dice_multiplier": None,
    "resources": [],
    "note": "str",
    "settle": "str",  # what nothing charges, which the Paid button records
}
UPKEEP_FEE = {
    **HIRE_FEE,
    "resources": [
        {
            "resource": "str",
            "amount": "int",
            "names": ["str"],
            "default_resource": "bool",
            "campaign_points": "bool",
        }
    ],
}  # with what pays it
COMPANIONS: dict[str, Any] = {
    "effective_stats": None,
    "mount": None,
    "pets": [],
}  # the bestiary rewrite step 4: on foot

HERO_SUMMARY = {
    **IDENTITY,
    **PICKS,
    "is_leader": "bool",
    "large": "bool",
    "caster": "str",
    "half_rate": "bool",
    "trading_action": "bool",
    "available_skills": {},
    "available_spell_types": [],  # the templates plan, phase 2: his spell lores, and what he was recruited as
    "fighter_key": "str",
    **MISSING,
    **STATS,
    **COMPANIONS,
    "items": [ITEM_SUMMARY],
    "skills": [NAMED],
    "specials": [SPECIAL_SUMMARY],
    "spells": [SPELL_SUMMARY],
    "warnings": [],  # a wizard in armour (William, 27 Nov 2026)
}
HERO_DETAIL = {
    **HERO_SUMMARY,
    "updated_at": "str",  # pass 2: the version a roster Save sends back
    "race": RACE,
    "advances": [],  # the advances he took, in the server's words (William, 29 Nov 2026)
    "taken_out": "int",  # how many he has taken out of action, from battle_kill (William, 29 Nov 2026)
    "accolades": [],  # his accolades, read with his row (apps/accolades, William, 3 Dec 2026)
    "deeds": "str",
    "notes": "str",  # the player's notes (William, 8 Nov 2026)
    "dead": "bool",
    "items": [ITEM_DETAIL],
    "skills": [SKILL_DETAIL],
    "specials": [SPECIAL_DETAIL],
    "spells": [SPELL_DETAIL],
}
HENCHMEN_SUMMARY = {
    **IDENTITY,
    "hire_cost": "int",  # decision 7: what one more member costs
    "loadout_each": "int",  # henchmen loadouts: one member's loadout, and the group's copies less gaps
    "loadout_total": "int",
    "max_size": "int",
    "large": "bool",
    "half_rate": "bool",
    "no_level_ups": "bool",
    "promotable": "bool",  # the templates plan, phase 2: Lad's got talent warns when not, and what it was recruited as
    "fighter_key": "str",
    "dead": "bool",
    "source_beast_id": None,  # recruited from a creature: its beast and kind
    "beast_kind": None,
    "is_animal": "bool",  # an animal group's paw on its card (William, 24 Nov 2026)
    **STATS,
    **COMPANIONS,
    "mounts": [],  # each kind of mount the members ride (the step 5 follow-up)
    "mount_warnings": [],  # a group riding more than one kind of mount (group mounts)
    "items": [{**ITEM_SUMMARY, "carriers": "int"}],  # a row: one copy each for the members who carry it
    "skills": [NAMED],
    "specials": [SPECIAL_SUMMARY],
    "henchmen": [MEMBER],
}
HENCHMEN_DETAIL = {
    **HENCHMEN_SUMMARY,
    "updated_at": "str",
    "race": RACE,
    "advances": [],  # the advances he took, in the server's words (William, 29 Nov 2026)
    "talent_used": "bool",  # the talent came up on the level-up still to roll (1 Dec 2026)
    "deeds": "str",
    "notes": "str",  # the player's notes (William, 8 Nov 2026)
    "items": [{**ITEM_DETAIL, "carriers": "int"}],
    "skills": [SKILL_DETAIL],
    "specials": [SPECIAL_DETAIL],
}
HIRELING_SUMMARY = {
    **IDENTITY,
    **PICKS,
    "kind": "str",  # the bestiary rewrite: a hired sword or a dramatis persona
    "hire_fee": HIRE_FEE,  # the fees and skill lists step: structured fees
    "upkeep_fee": UPKEEP_FEE,
    "rating": "int",
    "large": "bool",
    "caster": "str",
    "available_skills": {},
    "available_spell_types": [],  # the templates plan, phase 2
    "half_rate": "bool",
    "no_level_ups": "bool",
    "blood_pacted": "bool",
    "blood_pact_bonus": "int",  # blood pacts: +1 per skill or characteristic increase on the post-game's 2D6
    "can_blood_pact": "bool",
    "injury_table": "str",
    "stays": "str",
    "payment_note": "str",
    "dead": "bool",
    **MISSING,
    **STATS,
    **COMPANIONS,
    "items": [ITEM_SUMMARY],
    "skills": [NAMED],
    "specials": [SPECIAL_SUMMARY],
    "spells": [SPELL_SUMMARY],
    "warnings": [],  # a wizard in armour (William, 27 Nov 2026)
}
HIRELING_DETAIL = {
    **HIRELING_SUMMARY,
    "updated_at": "str",
    "race": RACE,
    "advances": [],  # the advances he took, in the server's words (William, 29 Nov 2026)
    "taken_out": "int",  # how many he has taken out of action, from battle_kill (William, 29 Nov 2026)
    "accolades": [],  # his accolades, read with his row (apps/accolades, William, 3 Dec 2026)
    "deeds": "str",
    "notes": "str",  # the player's notes (William, 8 Nov 2026)
    "items": [ITEM_DETAIL],
    "skills": [SKILL_DETAIL],
    "specials": [SPECIAL_DETAIL],
    "spells": [SPELL_DETAIL],
}
SHAPES = {
    HERO.key: (HERO_SUMMARY, HERO_DETAIL),
    HENCHMEN.key: (HENCHMEN_SUMMARY, HENCHMEN_DETAIL),
    HIRELING.key: (HIRELING_SUMMARY, HIRELING_DETAIL),
}
KIND_FIELDS: dict[str, dict[str, Any]] = {
    HERO.key: {"is_leader": True},
    HENCHMEN.key: {},
    HIRELING.key: {
        "hire_fee": make_fee(gold=30),
        "upkeep_fee": make_fee(gold=15, resources=[("Wyrdstone", 1)]),
    },  # fmt: skip
}


class RosterShapeCharacterisationTests(RosterTestCase):
    def _representative(self, kind: Kind) -> Any:
        """A fully populated unit, so every nested list has an entry to take the shape of."""
        unit = make_unit(
            kind,
            self.warband,
            race=self.race,
            price=40,
            xp=Decimal("3.5"),
            level_up=1,
            armour_save=5,
            deeds="Held the bridge",
            weapon_skill=4,
            **KIND_FIELDS[kind.key],
        )
        getattr(unit, kind.items).create(item=self.sword, cost=10)
        getattr(unit, kind.skills).create(skill=self.skills[0])
        getattr(unit, kind.specials).create(special=self.specials[0])
        if kind.spells:
            getattr(unit, kind.spells).create(spell=self.spells[0])
        return unit

    def test_list_rows_use_the_summary_shape(self):
        for kind in KINDS:
            with self.subTest(kind=kind.key):
                self._representative(kind)
                rows = self.client.get(unit_url(kind, self.warband.id)).json()
                self.assertEqual(shape(rows[0]), SHAPES[kind.key][0])

    def test_detail_list_and_single_get_use_the_detail_shape(self):
        for kind in KINDS:
            with self.subTest(kind=kind.key):
                unit = self._representative(kind)
                rows = self.client.get(unit_url(kind, self.warband.id, suffix="detail/")).json()
                single = self.client.get(unit_url(kind, self.warband.id, unit.id)).json()
                self.assertEqual(shape(rows[0]), SHAPES[kind.key][1])
                self.assertEqual(shape(single), SHAPES[kind.key][1])
                self.assertEqual(single, rows[0])

    def test_patch_and_level_up_respond_with_the_detail_shape(self):
        for kind in KINDS:
            with self.subTest(kind=kind.key):
                unit = self._representative(kind)
                patched = self.client.patch(
                    unit_url(kind, self.warband.id, unit.id), {"name": "Renamed"}, format="json"
                )
                self.assertEqual(patched.status_code, 200)
                self.assertEqual(shape(patched.json()), SHAPES[kind.key][1])

                advance = {"payload": {"advance": {"id": "WS", "label": "Weapon Skill"}}}
                levelled = self.client.post(
                    unit_url(kind, self.warband.id, unit.id, "level-up/"), advance, format="json"
                )
                self.assertEqual(levelled.status_code, 200)
                self.assertEqual(shape(levelled.json()), {**SHAPES[kind.key][1], "advances": ["str"]})

    def test_create_responds_with_the_detail_shape(self):
        for kind in KINDS:
            with self.subTest(kind=kind.key):
                payload: dict[str, Any] = {
                    "name": "Recruit",
                    "unit_type": "Trooper",
                    "race": self.race.id,
                    "price": 0,
                    "xp": 1,
                    "armour_save": 6,
                    "deeds": "None yet",
                    "items": [{"id": self.sword.id}],
                    "skill_ids": [self.skills[0].id],
                    "special_ids": [self.specials[0].id],
                }
                if kind.spells:
                    payload["spell_ids"] = [self.spells[0].id]
                if kind is HENCHMEN:
                    payload["henchmen"] = [{"name": "Alpha"}]
                if kind is HIRELING:  # its fees as typed by hand
                    payload |= {key: KIND_FIELDS[kind.key][key] for key in ("hire_fee", "upkeep_fee")}
                response = self.client.post(unit_url(kind, self.warband.id), payload, format="json")
                self.assertEqual(response.status_code, 201)
                self.assertEqual(shape(response.json()), SHAPES[kind.key][1])

    def test_a_unit_without_a_race_leaves_race_name_out(self):
        # race_name reads race.name, so DRF skips the key when there is no race; race_id and race are null
        keys: dict[str, tuple[dict[str, Any], dict[str, Any]]] = {
            HERO.key: (HERO_SUMMARY, HERO_DETAIL),
            HENCHMEN.key: (HENCHMEN_SUMMARY, HENCHMEN_DETAIL),
            HIRELING.key: (HIRELING_SUMMARY, HIRELING_DETAIL),
        }
        for kind in KINDS:
            with self.subTest(kind=kind.key):
                unit = make_unit(kind, self.warband)
                summary = self.client.get(unit_url(kind, self.warband.id)).json()[0]
                detail = self.client.get(unit_url(kind, self.warband.id, unit.id)).json()
                self.assertEqual(set(summary), set(keys[kind.key][0]) - {"race_name"})
                self.assertEqual(set(detail), set(keys[kind.key][1]) - {"race_name"})
                self.assertEqual((summary["race_id"], detail["race_id"], detail["race"]), (None, None, None))
