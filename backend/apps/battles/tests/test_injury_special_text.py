"""An injury's special carries the table's line even where the book's specials were never seeded (William, 4 Dec
2026: "leg wound injury from the battle came through properly but it doesnt have any description")."""

from apps.battles.services.injuries import granted_specials, injury_special, special_texts
from apps.special.kinds import INJURY
from apps.special.models import Special
from apps.warbands.tests.roster_support import RosterTestCase


class InjurySpecialTextTests(RosterTestCase):
    def test_a_campaigns_own_injury_special_is_made_with_the_tables_line(self):
        self.assertFalse(Special.objects.filter(campaign=None, name="Leg Wound").exists())

        special = injury_special("Leg Wound", self.campaign.id)

        self.assertEqual(special.campaign_id, self.campaign.id)
        self.assertEqual(special.description, special_texts()["leg wound"])
        self.assertIn("Movement", special.description)

    def test_an_own_injury_special_left_without_text_is_given_it(self):
        blank = Special.objects.create(campaign=self.campaign, name="Chest Wound", type=INJURY, description="")

        found = injury_special("Chest Wound", self.campaign.id)

        self.assertEqual(found.id, blank.id)
        blank.refresh_from_db()
        self.assertEqual(blank.description, special_texts()["chest wound"])

    def test_every_special_the_tables_grant_has_a_line(self):
        missing = [name for name in granted_specials() if not special_texts().get(name.casefold())]
        self.assertEqual(missing, [])
