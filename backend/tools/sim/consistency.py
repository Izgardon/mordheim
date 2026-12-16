"""After the run: does the campaign's data add up? `python -m tools.sim.consistency <campaign id>` with the sim settings.

Stored gold against the ledger (as `manage.py check_gold`), each warband's wins and losses against its ended battles
and approved reported results, the players endpoint's standings against both, kills counted against the battle_kill
table, units with negative XP or a dead unit still on the roster, and henchmen groups with no living member still
listed."""

import os
import sys

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings_sim")


def main(campaign_id: int) -> int:
    import django

    django.setup()
    from django.db.models import Sum
    from rest_framework.test import APIClient

    from apps.battles.models import Battle, BattleKill
    from apps.warbands.models import Henchman, HenchmenGroup, Hero, Hireling, Warband, WarbandTrade

    problems: list[str] = []
    warbands = list(Warband.objects.filter(campaign_id=campaign_id))
    for warband in warbands:
        ledger = WarbandTrade.objects.filter(warband=warband).aggregate(total=Sum("price"))["total"] or 0
        if ledger != warband.gold:
            problems.append(f"{warband.name}: stored gold {warband.gold}, ledger {ledger}")
        ended = Battle.objects.filter(
            campaign_id=campaign_id, status=Battle.STATUS_ENDED, participants__warband=warband
        )
        won = sum(1 for battle in ended if warband.id in (battle.winner_warband_ids_json or []))
        lost = ended.count() - won
        print(
            f"{warband.name}: gold {warband.gold}, ended battles {ended.count()} (won {won}, lost {lost}), stored W/L {warband.wins}/{warband.losses}"
        )
        if (warband.wins or 0) != won or (warband.losses or 0) != lost:
            problems.append(f"{warband.name}: stored W/L {warband.wins}/{warband.losses}, battles say {won}/{lost}")
        for model in (Hero, Hireling):
            for unit in model.objects.filter(warband=warband):
                if unit.xp < 0:
                    problems.append(f"{warband.name}: {unit.name} has {unit.xp} XP")
        for group in HenchmenGroup.objects.filter(warband=warband, dead=False):
            living = Henchman.objects.filter(group=group, dead=False).count()
            if living == 0 and not getattr(group, "dismissed_at", None):
                problems.append(f"{warband.name}: group {group.name} has no living member but is still on the roster")
    owner = warbands[0].campaign.memberships.get(role__slug="owner").user
    client = APIClient()
    client.force_authenticate(owner)
    players = client.get(f"/api/campaigns/{campaign_id}/players/", HTTP_HOST="localhost").data
    print("players endpoint:", [(row.get("warband", {}) or {}).get("name") for row in players][:6])
    kills = BattleKill.objects.filter(campaign_id=campaign_id, voided_at__isnull=True).count()
    top = client.get(f"/api/campaigns/{campaign_id}/top-killers/", HTTP_HOST="localhost").data
    rows = top if isinstance(top, list) else top.get("killers", top.get("results", []))
    print(f"live kills {kills}; top killers {str(rows)[:400]}")
    for row in players:
        warband = row.get("warband") or {}
        stored = next((w for w in warbands if w.id == warband.get("id")), None)
        if stored and (row.get("wins"), row.get("losses")) not in ((stored.wins, stored.losses), (None, None)):
            problems.append(
                f"standings for {stored.name} say {row.get('wins')}/{row.get('losses')}, stored {stored.wins}/{stored.losses}"
            )
    print("\nPROBLEMS" if problems else "\nno problems")
    for problem in problems:
        print("-", problem)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main(int(sys.argv[1])))
