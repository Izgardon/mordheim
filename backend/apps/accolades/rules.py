"""The accolades a unit earns (William, 3 Dec 2026: "Badges as well i want to do but just for units"; the plan is
docs/plans/accolades.md): one registry of every code, its name, its line in the server's words, its group (battle or
campaign), its tier (bronze, silver or gold: the medal's metal), its theme (what it is for: its ribbon's colour) and its
icon (a react-icons/gi name the frontend maps to its component).

Battle accolades are earned at most once each per unit per battle and are worked out from the battle's live kills
(apps/accolades/battle.py); where two are tiers of one feat the higher replaces the lower for that battle (`replaces`).
Campaign accolades are written once when earned (services/campaign.py), Veteran replacing Seasoned; `repeats` says
what makes another of the same one its own (an enemy avenged, a bounty, a run of battles).
"""

from dataclasses import dataclass

BATTLE, CAMPAIGN = "battle", "campaign"
# what it is for, which its ribbon's colour says (William, 3 Dec 2026): blades and kills, shooting, magic, endurance,
# coin and bounties
KILLS, SHOOTING, MAGIC, ENDURANCE, COIN = "kills", "shooting", "magic", "endurance", "coin"
THEMES = (KILLS, SHOOTING, MAGIC, ENDURANCE, COIN)
BRONZE, SILVER, GOLD = "bronze", "silver", "gold"
TIER_ORDER = {GOLD: 0, SILVER: 1, BRONZE: 2}
# what makes another award of a campaign accolade its own; a battle accolade's is its battle
ONCE, PER_ENEMY, PER_BOUNTY, PER_RUN = "once", "per_enemy", "per_bounty", "per_run"


@dataclass(frozen=True)
class Accolade:
    code: str
    name: str
    line: str
    group: str
    tier: str
    icon: str
    theme: str = KILLS  # what it is for (THEMES): its ribbon's colour
    replaces: str | None = None  # the lower tier of the same feat it takes the place of
    repeats: str = ONCE  # a campaign accolade's: once, or once per enemy, bounty or run

    def payload(self) -> dict[str, str]:
        return {
            "code": self.code,
            "name": self.name,
            "line": self.line,
            "group": self.group,
            "tier": self.tier,
            "icon": self.icon,
            "theme": self.theme,
        }


def _battle(code: str, name: str, line: str, tier: str, icon: str, replaces: str | None = None) -> Accolade:
    return Accolade(code, name, line, BATTLE, tier, icon, BATTLE_THEMES.get(code, KILLS), replaces)


def _campaign(code: str, name: str, line: str, tier: str, icon: str, theme: str, **more: str) -> Accolade:
    return Accolade(code, name, line, CAMPAIGN, tier, icon, theme, **more)


BATTLE_THEMES = {
    "sharpshooter": SHOOTING,
    "deadeye": SHOOTING,
    "volley": SHOOTING,
    "shot_and_steel": SHOOTING,
    "spellslinger": MAGIC,
    "battlemage": MAGIC,
    "spellstorm": MAGIC,
    "spellbreaker": MAGIC,
    "last_one_standing": ENDURANCE,
    "against_all_odds": ENDURANCE,
}  # the rest are kills

ACCOLADES: tuple[Accolade, ...] = (
    _battle(
        "first_blood",
        "First Blood",
        "The battle's first enemy taken out of action, in its first turn.",
        BRONZE,
        "GiBloodySword",
    ),
    _battle("rampage", "Rampage", "3 enemies taken out of action in one battle.", SILVER, "GiSwordsPower"),
    _battle("massacre", "Massacre", "5 enemies taken out of action in one battle.", GOLD, "GiTripleSkulls", "rampage"),
    _battle(
        "sharpshooter",
        "Sharpshooter",
        "2 enemies taken out of action by shooting in one battle.",
        SILVER,
        "GiArcheryTarget",
    ),
    _battle(
        "deadeye",
        "Deadeye",
        "4 enemies taken out of action by shooting in one battle.",
        GOLD,
        "GiBullseye",
        "sharpshooter",
    ),
    _battle("spellslinger", "Spellslinger", "An enemy taken out of action by magic.", BRONZE, "GiMagicSwirl"),
    _battle(
        "battlemage",
        "Battlemage",
        "3 enemies taken out of action by magic in one battle.",
        GOLD,
        "GiFireball",
        "spellslinger",
    ),
    _battle(
        "whirlwind", "Whirlwind", "2 enemies taken out of action in melee in the same turn.", SILVER, "GiWhirlwind"
    ),
    _battle(
        "volley", "Volley", "2 enemies taken out of action by shooting in the same turn.", SILVER, "GiArrowCluster"
    ),
    _battle(
        "spellstorm", "Spellstorm", "2 enemies taken out of action by magic in the same turn.", GOLD, "GiLightningTrio"
    ),
    _battle(
        "shot_and_steel",
        "Shot and Steel",
        "One enemy taken out of action by shooting and another in melee, in the same turn.",
        SILVER,
        "GiStrikingArrows",
    ),
    _battle("giant_slayer", "Giant Slayer", "A Large enemy taken out of action.", SILVER, "GiGiant"),
    _battle("kingslayer", "Kingslayer", "The enemy warband's leader taken out of action.", SILVER, "GiCrownedSkull"),
    _battle("spellbreaker", "Spellbreaker", "An enemy wizard or priest taken out of action.", BRONZE, "GiSpellBook"),
    _battle(
        "champion",
        "Champion",
        "3 or more enemies taken out of action, and at least half of those his warband took out.",
        GOLD,
        "GiLaurelsTrophy",
    ),
    _battle(
        "last_one_standing",
        "Last One Standing",
        "His warband won, and he was its only unit not out of action at the end.",
        GOLD,
        "GiFlagObjective",
    ),
    _battle(
        "against_all_odds",
        "Against All Odds",
        "Led his warband to victory over a warband rated 100 or more above it as the battle started.",
        GOLD,
        "GiSlingshot",
    ),
    _campaign("seasoned", "Seasoned", "5 battles fought.", BRONZE, "GiCheckedShield", ENDURANCE),
    _campaign("veteran", "Veteran", "10 battles fought.", GOLD, "GiBattleGear", ENDURANCE, replaces="seasoned"),
    _campaign(
        "unscathed",
        "Unscathed",
        "5 battles in a row without being taken out of action.",
        SILVER,
        "GiShieldReflect",
        ENDURANCE,
        repeats=PER_RUN,
    ),
    _campaign(
        "reaper", "Reaper", "5 kills: enemies he took out of action who then rolled Dead.", GOLD, "GiScythe", KILLS
    ),
    _campaign(
        "avenger",
        "Avenger",
        "Killed an enemy who had killed one of his own warband.",
        SILVER,
        "GiDrippingSword",
        KILLS,
        repeats=PER_ENEMY,
    ),
    _campaign(
        "nemesis",
        "Nemesis",
        "Took the same enemy out of action in 2 different battles.",
        SILVER,
        "GiAngryEyes",
        KILLS,
        repeats=PER_ENEMY,
    ),
    _campaign(
        "defied_death", "Defied Death", "Lived through 3 serious injury rolls.", SILVER, "GiHeartBeats", ENDURANCE
    ),
    _campaign("battle_scarred", "Battle-scarred", "Carries 3 injuries at once.", BRONZE, "GiBandageRoll", ENDURANCE),
    _campaign(
        "bounty_hunter",
        "Bounty Hunter",
        "His take-down earned a bounty.",
        SILVER,
        "GiWantedReward",
        COIN,
        repeats=PER_BOUNTY,
    ),
    _campaign(
        "wanted",
        "Wanted",
        "3 battles with a bounty on his head without being taken out of action.",
        SILVER,
        "GiTargeted",
        COIN,
        repeats=PER_BOUNTY,
    ),
    _campaign(
        "gilded",
        "Gilded",
        "Kit worth 500 gc or more at the items' prices.",
        GOLD,
        "GiOpenTreasureChest",
        COIN,
    ),
)

BY_CODE: dict[str, Accolade] = {accolade.code: accolade for accolade in ACCOLADES}
BATTLE_CODES = tuple(accolade.code for accolade in ACCOLADES if accolade.group == BATTLE)
CAMPAIGN_CODES = tuple(accolade.code for accolade in ACCOLADES if accolade.group == CAMPAIGN)
# the place each takes in a row of badges: gold first, then the registry's order
SHOWN_ORDER = {accolade.code: (TIER_ORDER[accolade.tier], index) for index, accolade in enumerate(ACCOLADES)}


def name_of(code: str) -> str:
    return BY_CODE[code].name
