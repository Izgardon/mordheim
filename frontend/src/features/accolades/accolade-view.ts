import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";
import { formatDate } from "@/lib/dates";

import type { AccoladeRegistry } from "./api/accolade-queries";
import type { Accolade, AccoladeEarned, UnitAccolade } from "./types";

/** How many medals a collapsed card stacks before "+N" (William, 3 Dec 2026). */
export const STACK_SHOWN = 6;

const TIER_RANK = { gold: 0, silver: 1, bronze: 2 } as const;

/** A unit's accolade with the registry's words for it. */
export type ShownAccolade = UnitAccolade & { accolade: Accolade & { order: number } };

/** Whether the campaign has accolades on (a workshop shows none: it plays no battles). */
export function accoladesOn(campaign: Pick<CampaignSummary, "accolades"> | null | undefined) {
  return campaign?.accolades !== false;
}

/** His accolades as the server ordered them (gold first), each with its words; one this build doesn't know left out. */
export function shownAccolades(held: UnitAccolade[] | undefined, registry: AccoladeRegistry) {
  return (held ?? []).flatMap((entry): ShownAccolade[] => {
    const accolade = registry.get(entry.code);
    return accolade ? [{ ...entry, accolade }] : [];
  });
}

/**
 * A henchmen group's members' accolades together, as its collapsed card stacks them (William, 3 Dec
 * 2026): each code once, its counts added and its times together, in the server's order (gold first,
 * then the registry's).
 */
export function membersAccolades(
  members: { accolades?: UnitAccolade[] }[],
  registry: AccoladeRegistry
) {
  const merged = new Map<string, UnitAccolade>();
  for (const member of members) {
    for (const entry of member.accolades ?? []) {
      const held = merged.get(entry.code);
      merged.set(
        entry.code,
        held
          ? { ...held, count: held.count + entry.count, earned: [...held.earned, ...entry.earned] }
          : entry
      );
    }
  }
  const rank = (code: string) => {
    const accolade = registry.get(code);
    return accolade ? TIER_RANK[accolade.tier] * 1000 + accolade.order : Number.MAX_SAFE_INTEGER;
  };
  return [...merged.values()]
    .map((entry) => ({
      ...entry,
      earned: [...entry.earned].sort((a, b) => a.at.localeCompare(b.at)),
    }))
    .sort((a, b) => rank(a.code) - rank(b.code));
}

/** When and where he earned it: "Battle 7 · 30/11/26", or the date alone. */
export function earnedText(earned: AccoladeEarned) {
  const date = formatDate(earned.at);
  return earned.battle_number ? `Battle ${earned.battle_number} · ${date}` : date;
}
