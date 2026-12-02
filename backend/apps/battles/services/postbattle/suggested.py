"""What postbattle suggests to the player, and the rules it plays by, from the server (IMP-52, BATL-CQ-03).

`suggested_postbattle` is today's rule, which the postbattle page worked out on its own until now:
- XP: 1 for each hero and hired sword (0 for one with no level-ups, and for a dramatis persona, who gains none) plus 1
  per live kill that earns XP, plus 1 for a winning warband's leader (Winning Leader, BATL-NEW-09); a henchmen group
  earns 1, the same for each member (0 when any has no level-ups), and nothing for kills (William, 28 Nov 2026:
  "henchmen dont earn experience for kills generally"; the player adds any by hand). Each of them that gains XP also
  takes the underdog bonus of a warband rated under its strongest opponent, unless the campaign turned it off
  (postbattle/underdog.py, William, 2 Dec 2026). Each unit's suggestion lists
  its `reasons` (`[{"label": "survived", "xp": 1}, {"label": "2 kills", "xp": 2}, {"label": "winning leader",
  "xp": 1}]`), which add up to its `xp_earned`, and the `level_ups` that XP would earn (services/postbattle/level_ups.py);
- exploration dice: the chart's `dice_per_hero` for each selected hero still in action, its `dice_for_win` more for a
  winner (the player's own declaration while the others still fight, decision 4), at most its `max_dice`;
- upkeep: every hireling on the battle's roster but one who stays for one battle, misses games, is sworn to a blood
  pact (units/services/blood_pacts.py) or has no upkeep (a fee
  of kind none), at his upkeep fee: its gold as `cost` (none for a fee in his rules), its resource lines and its note
  when it has them (the fees and skill lists step);
- dismiss (only when there is one): each selected hireling who stays for one battle, suggested to leave (never
  forced);
- mount survival (only when there is one): a D6 for each selected rider taken out of action on his mount
  (services/postbattle/mounts.py).

`rules` are the campaign's exploration chart in outline (its id and name, its income table and note, and the dice
limits: its places and their rules text are read from `campaigns/<id>/exploration/`, so no broadcast carries
them), and the serious injury tables with the campaign's hero death roll
(henchmen, and hirelings on the henchman table, roll a d6; the battle roster shows each hireling's `injuryTable`):
only the d6 and the campaign's hero table, the ones its units roll on, so the rules fit the end of the fight's
broadcast (services/broadcast.py).
"""

from collections.abc import Iterable

from apps.campaigns.models import CampaignSettings
from apps.exploration.chart import Chart
from apps.exploration.selectors import chart_for

from ...models import Battle, BattleKill, BattleParticipant
from ...validation.config import normalize_unit_information
from ..exploration import exploration_table
from ..injuries import injury_tables
from ..kills import count_by_unit, live_kills
from ..random_mutations import random_mutation_table
from ..selection import selected_unit_keys
from .kill_list import unit_kills
from .level_ups import add_level_ups, unit_rows
from .mounts import mount_survival
from .underdog import battle_ratings, underdog_xp


def _xp_kills(kills: Iterable[BattleKill], warband_id: int) -> dict[str, int]:
    return dict(count_by_unit(kills, warband_id, xp_only=True))


def _suggestion(*reasons: tuple[str, int] | None) -> dict:
    """A unit's suggested XP and why: the reasons that apply, which add up to it."""
    listed = [{"label": label, "xp": xp} for label, xp in filter(None, reasons)]
    return {"xp_earned": sum(reason["xp"] for reason in listed), "reasons": listed}


def _kills(count: int) -> tuple[str, int] | None:
    return (f"{count} kill{'' if count == 1 else 's'}", count) if count else None


SURVIVED = ("survived", 1)
UNDERDOG = "underdog"
NO_LEVEL_UPS = ("no level-ups", 0)
DRAMATIS_PERSONA = ("dramatis persona", 0)  # gains no XP


def _underdog(bonus: int) -> tuple[str, int] | None:
    return (UNDERDOG, bonus) if bonus else None


def _hero_results(heroes: list[dict], kills: dict[str, int], winner: bool, underdog: int) -> dict[str, dict]:
    return {
        hero["key"]: _suggestion(
            SURVIVED,
            _kills(kills.get(hero["key"], 0)),
            ("winning leader", 1) if winner and hero.get("isLeader") else None,
            _underdog(underdog),
        )
        for hero in heroes
    }


def _group_results(groups: list[dict], selected: set[str], underdog: int) -> dict[str, dict]:
    """A henchmen group's XP, the same for each member: 1 and any underdog bonus, never anything for kills."""
    results: dict[str, dict] = {}
    for group in groups:
        members = [member for member in group.get("members", []) if member.get("key") in selected]
        if not members:
            continue
        no_level_ups = any(member.get("noLevelUps") for member in members)
        suggestion = _suggestion(NO_LEVEL_UPS) if no_level_ups else _suggestion(SURVIVED, _underdog(underdog))
        results.update({member["key"]: suggestion for member in members})
    return results


def _hireling_results(swords: list[dict], kills: dict[str, int], underdog: int) -> dict[str, dict]:
    results = {}
    for sword in swords:
        if sword.get("hirelingKind") == "dramatis_persona":
            results[sword["key"]] = _suggestion(DRAMATIS_PERSONA)
        elif sword.get("noLevelUps"):
            results[sword["key"]] = _suggestion(NO_LEVEL_UPS)
        else:
            results[sword["key"]] = _suggestion(SURVIVED, _kills(kills.get(sword["key"], 0)), _underdog(underdog))
    return results


def _upkeep_gold(fee: dict) -> int | None:
    """An upkeep's gold: none for a fee in his rules (special), 0 when the fee names none."""
    if fee.get("kind", "gold") != "gold":
        return None
    gold = fee.get("gold")
    return max(0, int(gold)) if isinstance(gold, int) and not isinstance(gold, bool) else 0


def _upkeep(hirelings: list[dict]) -> dict[str, dict]:
    """Each hireling's upkeep, but for one who stays for one battle (he leaves after it, so nothing keeps him on), one
    missing games (he missed this battle), one pact-sworn (a blood pact "pays no upkeep") or one with no upkeep.

    A pact sworn during this post-game changes nothing here: the roster is the snapshot `start/` kept, and the book
    rolls for the pact after the upkeep is paid, so he pays this battle's and none after it."""
    entries = {}
    for sword in hirelings:
        if sword.get("stays") == "one_battle" or sword.get("missingGames") or sword.get("bloodPacted"):
            continue
        fee = sword.get("upkeepFee") or {}
        if fee.get("kind") == "none":
            continue
        entry = {"unit_name": sword.get("displayName"), "cost": _upkeep_gold(fee)}
        lines = [{"resource": line["resource"], "amount": line["amount"]} for line in fee.get("resources") or []]
        if lines:  # left out when empty: the broadcast fits Pusher's 10 KB (item 8)
            entry["resources"] = lines
        if fee.get("note"):
            entry["note"] = fee["note"]
        entries[sword["key"]] = entry
    return entries


def _dismiss(swords: list[dict]) -> dict[str, dict]:
    """The selected hirelings who stay for one battle: this one."""
    return {
        sword["key"]: {"unit_name": sword.get("displayName"), "reason": "stays_one_battle"}
        for sword in swords
        if sword.get("stays") == "one_battle"
    }


def won(battle: Battle, participant: BattleParticipant) -> bool:
    """Whether the suggestions count the player as a winner: the battle's winners once the fight is over, his own
    declaration while the others still fight (decision 4)."""
    if battle.status == Battle.STATUS_ACTIVE:
        return participant.declared_result == BattleParticipant.DECLARED_WON
    return participant.warband_id in (battle.winner_warband_ids_json or [])


def _dice_count(in_action: int, winner: bool, chart: Chart) -> int:
    """The dice the chart suggests: one per hero still in action and one for a win, by the chart's own numbers."""
    rolled = in_action * chart.dice_per_hero + int(winner) * chart.dice_for_win
    return max(0, min(chart.max_dice, rolled))


def suggested_postbattle(
    battle: Battle, participant: BattleParticipant, live: Iterable[BattleKill], chart: Chart, underdog: int = 0
) -> dict:
    """The player's suggested XP per unit, exploration dice, upkeep and who leaves, from his battle roster;
    `underdog` is his warriors' underdog bonus (postbattle/underdog.py)."""
    roster = participant.roster_json or {}
    selected = selected_unit_keys(participant)
    kills = _xp_kills(live, participant.warband_id)
    heroes = [hero for hero in roster.get("heroes", []) if hero.get("key") in selected]
    swords = [sword for sword in roster.get("hirelings", []) if sword.get("key") in selected]
    winner = won(battle, participant)
    unit_results = {**_hero_results(heroes, kills, winner, underdog), **_hireling_results(swords, kills, underdog)}
    unit_results.update(_group_results(roster.get("henchmenGroups", []), selected, underdog))
    information = normalize_unit_information(participant.unit_information_json)
    in_action = [hero for hero in heroes if not information.get(hero["key"], {}).get("out_of_action")]
    suggested = {
        "unit_results": unit_results,
        "exploration": {"dice_count": _dice_count(len(in_action), winner, chart)},
        "upkeep": {"entries": _upkeep(roster.get("hirelings", []))},
    }
    leaving = _dismiss(swords)
    if leaving:  # only when someone leaves, as an upkeep's empty resources are left out: the broadcast's 10 KB (item 8)
        suggested["dismiss"] = {"entries": leaving}
    if at_risk := mount_survival(participant, selected, information):  # only when a mount may die (step 5)
        suggested["mount_survival"] = {"entries": at_risk}
    return suggested


def postbattle_rules(hero_death_roll: str, chart: Chart) -> dict:
    """The postbattle rules, and in a D100 campaign the random mutation table its 100, Mutation, rolls on."""
    tables = injury_tables()
    rules = {
        "exploration_chart": {"id": chart.id, "name": chart.name},
        "exploration_table": exploration_table(chart),
        "exploration_income_note": chart.income_note,  # a chart that pays no shards says what its total gives
        "exploration_dice": {"max": chart.max_dice, "max_chosen": chart.max_chosen},
        "hero_death_roll": hero_death_roll,
        "injury_tables": {roll: tables[roll] for roll in ("d6", hero_death_roll) if roll in tables},
    }
    if hero_death_roll == "d100":
        rules["random_mutations"] = list(random_mutation_table())
    return rules


def rules_for(settings: CampaignSettings | None, chart: Chart) -> dict:
    return postbattle_rules((settings.hero_death_roll if settings else None) or "d66", chart)


def broadcast_rules(rules: dict) -> dict:
    """The rules as a broadcast carries them: without the injury tables' book lines (some 4 KB of the message's 10 KB)
    and the random mutation table, which every page has from its state or its write's answer and keeps
    (useCampaignBattleRules)."""
    tables = {
        roll: [{key: value for key, value in row.items() if key != "text"} for row in rows]
        for roll, rows in rules["injury_tables"].items()
    }
    return {**{key: value for key, value in rules.items() if key != "random_mutations"}, "injury_tables": tables}


def underdog_ratings(settings: CampaignSettings | None, everyone: Iterable[BattleParticipant]) -> dict[int, int]:
    """The ratings the underdog bonus compares (none while the campaign has it off): every player of the battle."""
    if settings is not None and not settings.underdog_experience:
        return {}
    return battle_ratings(everyone)


def suggestions_for(
    battle: Battle,
    participants: list[BattleParticipant],
    settings: CampaignSettings | None,
    chart: Chart,
    live: list[BattleKill] | None = None,
    everyone: list[BattleParticipant] | None = None,
) -> dict[int, dict]:
    """Each player's `suggested_postbattle` by user id (players read with their battle rosters), with the level-ups
    each unit's XP would earn: the live kills (unless given) and at most one read per unit kind for all. `everyone`
    is every player of the battle, whose ratings the underdog bonus compares (the players given, unless sent)."""
    if live is None:
        live = list(live_kills(battle.id))
    ratings = underdog_ratings(settings, participants if everyone is None else everyone)
    suggestions = {
        entry.user_id: suggested_postbattle(battle, entry, live, chart, underdog_xp(ratings, entry.warband_id))
        for entry in participants
    }
    keys = {key for suggestion in suggestions.values() for key in suggestion["unit_results"]}
    rows = unit_rows([entry.roster_json or {} for entry in participants], keys)
    for suggestion in suggestions.values():
        add_level_ups(suggestion["unit_results"], rows, settings)
    return suggestions


def postbattle_guide(battle: Battle, participant: BattleParticipant) -> dict:
    """`suggested_postbattle`, `rules` and `unit_kills` (his units' kills by victim, BATL-NEW-06) for the postbattle
    page's state: the player's battle roster, the live kills (with their events, for the notes) and his units' XP (up to three reads); the
    campaign's settings come with the battle, the participants with the snapshot."""
    settings = getattr(battle.campaign, "settings", None)
    chart = chart_for(battle.campaign_id, settings.exploration_chart_id if settings else None)
    kills = list(live_kills(battle.id).select_related("event").order_by("id"))
    everyone = list(battle.participants.all())
    suggested = suggestions_for(battle, [participant], settings, chart, kills, everyone)
    return {
        "suggested_postbattle": suggested[participant.user_id],
        "rules": rules_for(settings, chart),
        "unit_kills": unit_kills(participant.warband_id, kills, everyone),
    }
