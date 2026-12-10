"""The battle accolades a fight earned (rules.py's battle group), worked out from the battle's live kills and its
out-of-action data, as its pivotal moments are (apps/campaigns/pivotal_moments.py, which makes each of these a moment).

Only enemies count (William, 3 Dec 2026: "just not 'other groups'"): a take-down whose victim belongs to another
warband in the battle, his temporary units included, never a neutral creature or someone named by hand. Each unit
earns each accolade at most once in a battle, and where two are tiers of one feat only the higher is earned (Massacre,
not Rampage too). An award tied to a take-down is placed at the one that earned it (the third for Rampage, the second
of a turn for Whirlwind); Champion, Last One Standing and Against All Odds are the battle's result, with none.
"""

from collections import Counter, defaultdict
from collections.abc import Callable, Iterable
from dataclasses import dataclass

from apps.battles.models import Battle, BattleKill
from apps.battles.models.kill import FIGHT
from apps.battles.services.fighters import Fighter, Unit, fight_order, killer, unit_id

AGAINST_ALL_ODDS_GAP = 100  # the beaten warband was rated this much or more above his as the battle started


@dataclass(frozen=True)
class Award:
    """A battle accolade earned: its code, the unit and his warband, the moment's line, and the take-down it is
    placed at (None for one the battle's result earned)."""

    code: str
    warband_id: int
    unit: Unit
    detail: str
    kill: BattleKill | None = None


def is_enemy(kill: BattleKill) -> bool:
    """The victim was one of another warband's own (his temporary units too): never a creature or someone else."""
    return kill.victim_warband_id is not None and kill.victim_warband_id != kill.killer_warband_id


def _named(kills: Iterable[BattleKill]) -> str:
    names = [kill.victim_called() for kill in kills]
    return f"{', '.join(names[:-1])} and {names[-1]}" if len(names) > 1 else "".join(names)


class _Found:
    def __init__(self) -> None:
        self.awards: list[Award] = []

    def add(self, code: str, kill: BattleKill, detail: str) -> None:
        self.awards.append(Award(code, kill.killer_warband_id, killer(kill), detail, kill))


def _tallies(found: _Found, kills: list[BattleKill]) -> None:
    """One unit's take-downs in the battle, in fight order: Rampage or Massacre, Sharpshooter or Deadeye,
    Spellslinger or Battlemage, and his first of a Large enemy, a leader and a caster."""
    name = kills[0].killer_called(start=True)
    shot = [kill for kill in kills if kill.how == "shooting"]
    magic = [kill for kill in kills if kill.how == "magic"]
    tiers = (
        (kills, 5, "massacre", 3, "rampage", f"{name} took {len(kills)} enemies out of action."),
        (shot, 4, "deadeye", 2, "sharpshooter", f"{name} took {len(shot)} enemies out of action by shooting."),
        (magic, 3, "battlemage", 1, "spellslinger", f"{name} took {len(magic)} enemies out of action with magic."),
    )
    for rows, high, high_code, low, low_code, detail in tiers:
        if len(rows) >= high:
            found.add(high_code, rows[high - 1], detail)
        elif len(rows) >= low:
            if low_code == "spellslinger" and len(rows) == 1:
                detail = f"{name} took {rows[0].victim_called()} out of action with magic."
            found.add(low_code, rows[low - 1], detail)
    firsts: tuple[tuple[str, Callable[[BattleKill], bool], str], ...] = (
        ("giant_slayer", lambda kill: kill.victim_large, "{name} took the large target {victim} out of action."),
        ("kingslayer", lambda kill: kill.victim_leader, "{name} took the enemy leader {victim} out of action."),
        ("spellbreaker", lambda kill: bool(kill.victim_caster), "{name} took the caster {victim} out of action."),
    )
    for code, test, line in firsts:
        if first := next((kill for kill in kills if test(kill)), None):
            found.add(code, first, line.format(name=name, victim=first.victim_called()))


def _turns(found: _Found, kills: list[BattleKill]) -> None:
    """One unit's take-downs turn by turn: the first turn with two in melee (Whirlwind), by shooting (Volley), with
    magic (Spellstorm), and one shot and one in melee (Shot and Steel)."""
    name = kills[0].killer_called(start=True)
    by_turn: dict[int, list[BattleKill]] = defaultdict(list)
    for kill in kills:
        if kill.phase == FIGHT and kill.round is not None:
            by_turn[kill.round].append(kill)
    earned: set[str] = set()
    for turn in sorted(by_turn):
        how = {way: [kill for kill in by_turn[turn] if kill.how == way] for way in ("melee", "shooting", "magic")}
        for code, way, phrase in (
            ("whirlwind", "melee", "in melee"),
            ("volley", "shooting", "by shooting"),
            ("spellstorm", "magic", "with magic"),
        ):
            if code not in earned and len(how[way]) >= 2:
                earned.add(code)
                found.add(code, how[way][1], f"{name} took {_named(how[way][:2])} out of action {phrase}.")
        if "shot_and_steel" not in earned and how["shooting"] and how["melee"]:
            earned.add("shot_and_steel")
            shot, cut = how["shooting"][0], how["melee"][0]
            detail = f"{name} took {shot.victim_called()} out of action by shooting and {cut.victim_called()} in melee."
            found.add("shot_and_steel", max(shot, cut, key=fight_order), detail)


def _champions(found: _Found, fighters: list[Fighter], kills: list[BattleKill]) -> None:
    """Champion: 3 or more of his warband's enemy take-downs, and at least half of them."""
    for fighter in fighters:
        theirs = [kill for kill in kills if kill.killer_warband_id == fighter.participant.warband_id]
        counts = Counter(unit_id(kill) for kill in theirs)
        units = {unit_id(kill): killer(kill) for kill in theirs}
        for who, count in counts.items():
            if count >= 3 and count * 2 >= len(theirs):
                detail = f"{units[who].name} took {count} of the {len(theirs)} enemies {fighter.name} took out."
                found.awards.append(Award("champion", fighter.participant.warband_id, units[who], detail))


def _last_standing(found: _Found, fighter: Fighter) -> None:
    standing = [key for key in fighter.selected if key not in fighter.out]
    if len(fighter.selected) >= 2 and len(standing) == 1:
        survivor = fighter.unit(standing[0])
        detail = f"{survivor.name} was the last of {fighter.name} standing."
        found.awards.append(Award("last_one_standing", fighter.participant.warband_id, survivor, detail))


def _leader_key(fighter: Fighter) -> str | None:
    """His warband's leader in the battle's roster, when he fought in it."""
    roster = fighter.participant.roster_json if isinstance(fighter.participant.roster_json, dict) else {}
    for hero in roster.get("heroes", []):
        if isinstance(hero, dict) and hero.get("isLeader") and hero.get("key") in fighter.selected:
            return str(hero["key"])
    return None


def _against_all_odds(found: _Found, fighter: Fighter, losers: list[Fighter]) -> None:
    rating = fighter.participant.start_rating
    rated = [entry for entry in losers if entry.participant.start_rating is not None]
    leader = _leader_key(fighter)
    if rating is None or not rated or leader is None:
        return
    strongest = max(rated, key=lambda entry: entry.participant.start_rating or 0)
    theirs = strongest.participant.start_rating or 0
    if theirs - rating < AGAINST_ALL_ODDS_GAP:
        return
    unit = fighter.unit(leader)
    detail = f"{unit.name} led {fighter.name} (rating {rating}) to victory over {strongest.name} (rating {theirs})."
    found.awards.append(Award("against_all_odds", fighter.participant.warband_id, unit, detail))


def _take_downs(found: _Found, enemies: list[BattleKill]) -> None:
    """The accolades placed at a take-down (`enemies`: the enemy take-downs in fight order): First Blood, then each
    unit's tallies and turns."""
    first = next((kill for kill in enemies if kill.phase == FIGHT), None)
    if first is not None and first.round == 1:
        found.add(
            "first_blood", first, f"{first.killer_called(start=True)} drew first blood against {first.victim_called()}."
        )
    by_unit: dict[str, list[BattleKill]] = defaultdict(list)
    for kill in enemies:
        by_unit[unit_id(kill)].append(kill)
    for theirs in by_unit.values():
        _tallies(found, theirs)
        _turns(found, theirs)


def earned_at(kill: BattleKill, kills: list[BattleKill]) -> list[str]:
    """The codes of the accolades placed at one take-down as the fight stands (`kills`: the battle's live kills, his
    among them): First Blood, a tally or a turn this kill completed."""
    found = _Found()
    _take_downs(found, sorted((entry for entry in kills if is_enemy(entry)), key=fight_order))
    return [award.code for award in found.awards if award.kill is not None and award.kill.id == kill.id]


def battle_awards(battle: Battle, fighters: list[Fighter], kills: list[BattleKill]) -> list[Award]:
    """The battle accolades its fight earned (`kills`: its live kills in fight order)."""
    found = _Found()
    in_it = {fighter.participant.warband_id for fighter in fighters}
    enemies = [kill for kill in kills if is_enemy(kill) and kill.killer_warband_id in in_it]
    _take_downs(found, enemies)
    _champions(found, fighters, enemies)
    winners = set(battle.winner_warband_ids_json or [])
    losers = [fighter for fighter in fighters if fighter.participant.warband_id not in winners]
    for fighter in fighters:
        if fighter.participant.warband_id in winners:
            _last_standing(found, fighter)
            _against_all_odds(found, fighter, losers)
    return found.awards
