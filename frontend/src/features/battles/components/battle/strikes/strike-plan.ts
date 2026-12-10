import type { BattleEvent } from "@/features/battles/types/battle-types";

import { sideId } from "../battle-units";
import { creatureMarkKey, unitMarkKey } from "../round-marks";

/**
 * A kill or an out of action as the battle screen plays it (William, 10 Dec 2026: the killer's card
 * sends the slash, arrow or magic and the killed card receives it; the victim bleeds, dims and his
 * stat line cracks; the killer flashes ember and his count ticks up; an accolade's medal drops onto
 * him). Read from the timeline's events, whoever wrote them, so a kill arriving over the battle's
 * channel plays as one written here does.
 */
export type StrikeTheme = "melee" | "shooting" | "magic" | "other";

export type Strike = {
  /** The event it plays. */
  id: number;
  /** How the kill was made; null for a model put out of action with no kill. */
  theme: StrikeTheme | null;
  /** The killer's card, by its mark key (`round-marks.ts`), and his side's chip in the strip. */
  killer: string | null;
  killerSide: string | null;
  /** The victim's card and his side's chip; null for a name typed in. */
  victim: string | null;
  victimSide: string | null;
  /** He goes out of action with it: blood, a dimming card and a cracked stat line. */
  falls: boolean;
  /** The battle accolades the kill earned, by code, as the server said. */
  accolades: string[];
  /** Written by the reader: it plays where he is, with no scroll. */
  own: boolean;
};

const THEMES: readonly StrikeTheme[] = ["melee", "shooting", "magic", "other"];

/** A kill's theme by how it was made; a kill that never said plays as "other". */
export const strikeTheme = (how: unknown): StrikeTheme =>
  THEMES.includes(how as StrikeTheme) ? (how as StrikeTheme) : "other";

/** The most of one batch played (a read that fills a gap may bring many): the newest. */
export const MOST_AT_ONCE = 3;

const text = (value: unknown) => (typeof value === "string" && value ? value : null);
const id = (value: unknown) => (typeof value === "number" ? value : null);

function unitOf(unit: unknown): { key: string | null; side: string | null } {
  const entry = (unit ?? {}) as Record<string, unknown>;
  const warband = id(entry.warband_id);
  const neutral = text(entry.neutral_key);
  if (neutral) return { key: creatureMarkKey(neutral), side: null };
  const key = text(entry.unit_key);
  return {
    key: warband !== null && key ? unitMarkKey(warband, key) : null,
    side: warband !== null ? sideId.warband(warband) : null,
  };
}

/** What an event plays, or null: a kill in the fight, or a model of a side or a creature put out. */
export function strikeOf(event: BattleEvent, userId: number | undefined): Strike | null {
  if (event.voided_at) return null;
  const own = event.actor_user_id !== null && event.actor_user_id === userId;
  const base = { id: event.id, own, accolades: [] as string[] };
  if (event.type === "unit_kill_recorded") {
    const payload = event.payload_json;
    if (payload.source === "postbattle") return null;
    const killer = unitOf(payload.killer);
    const victim = unitOf(payload.victim);
    const accolades = Array.isArray(payload.accolades)
      ? payload.accolades.filter((code): code is string => typeof code === "string")
      : [];
    return {
      ...base,
      theme: strikeTheme(payload.how),
      killer: killer.key,
      killerSide: killer.side,
      victim: victim.key,
      victimSide: victim.side,
      falls: payload.victim_ooa === true,
      accolades,
    };
  }
  const put = { ...base, theme: null, killer: null, killerSide: null, falls: true };
  if (event.type === "unit_ooa_set") {
    const victim = unitOf(event.payload_json.unit);
    return victim.key ? { ...put, victim: victim.key, victimSide: victim.side } : null;
  }
  if (event.type === "neutral_ooa_set" && event.payload_json.out_of_action === true) {
    const neutral = (event.payload_json.neutral ?? {}) as Record<string, unknown>;
    const key = text(neutral.key);
    const group = text(neutral.group_key);
    return key
      ? { ...put, victim: creatureMarkKey(key), victimSide: group ? sideId.neutral(group) : null }
      : null;
  }
  return null;
}

/**
 * The strikes of the events not seen before (each marked seen), the newest few; the first read is
 * the baseline, so arriving at the battle plays nothing.
 */
export function freshStrikes(
  events: BattleEvent[],
  seen: Set<number>,
  userId: number | undefined
): Strike[] {
  const fresh: Strike[] = [];
  for (const event of events) {
    if (seen.has(event.id)) continue;
    seen.add(event.id);
    const strike = strikeOf(event, userId);
    if (strike) fresh.push(strike);
  }
  return fresh.slice(-MOST_AT_ONCE);
}

/** The events undone (a kill's undo voids it, and says which): their strikes play no more. */
export function voidedIds(events: BattleEvent[]): Set<number> {
  const voided = new Set<number>();
  for (const event of events) {
    if (event.voided_at) voided.add(event.id);
    if (event.type === "unit_kill_voided" && typeof event.payload_json.voided_event_id === "number")
      voided.add(event.payload_json.voided_event_id);
  }
  return voided;
}
