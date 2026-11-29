import type { BattlePostbattleState } from "@/features/battles/types/battle-types";
import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";
import type { WarbandSheet } from "@/features/warbands/types/warband-sheet";
import type { HenchmenGroup, WarbandHero } from "@/features/warbands/types/warband-types";

import type { TalentContext } from "./AftermathTalent";

/** What the Experience tab needs for a group's lad's got talent, from the post-game's reads. */
export function talentContext(
  campaignId: number,
  warbandId: number,
  sheet: WarbandSheet | undefined,
  campaign: CampaignSummary | null,
  draft: BattlePostbattleState
): TalentContext {
  return {
    campaignId,
    warbandId,
    groups: (sheet?.henchmen_groups ?? []) as HenchmenGroup[],
    heroes: (sheet?.heroes ?? []) as WarbandHero[],
    maxHeroes: campaign?.max_heroes ?? null,
    names: Object.fromEntries(
      Object.entries(draft.unit_results).map(([key, result]) => [
        Number(key.split(":")[1]),
        result.unit_name,
      ])
    ),
  };
}
