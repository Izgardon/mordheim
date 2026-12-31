import { listed, payloadOf, renderGoldBadge, stop, type LogFormatter } from "./badges";

type BattleCompletePayload = {
  result?: "won" | "lost" | "no_winner";
  with?: string[];
  against?: string[];
};

type BattleExplorationPayload = {
  dice?: number[];
  amount?: number | null;
  resource?: string | null;
  rerolls?: unknown[];
  places?: unknown[];
};

type ItemsLostPayload = { units?: Array<{ unit_name?: string; items?: unknown } | null> };

type WarningsPayload = { warnings?: Array<{ message?: unknown } | null> };

type BattleFindsPayload = {
  gold_crowns?: number;
  items?: Array<{ name?: string } | null>;
};

const names = (values: unknown) =>
  Array.isArray(values)
    ? values.filter(
        (value): value is string => typeof value === "string" && value.trim().length > 0
      )
    : [];

const battleComplete: LogFormatter = (log) => {
  const payload = payloadOf<BattleCompletePayload>(log);
  const withNames = names(payload.with);
  const againstNames = names(payload.against);
  if (payload.result === "no_winner") {
    // "No winner" records no wins or losses (decision 8).
    const sides = [
      withNames.length > 0 ? ` with ${withNames.join(", ")}` : "",
      againstNames.length > 0 ? ` against ${againstNames.join(", ")}` : "",
    ].join("");
    return `The battle${sides} ended with no winner.`;
  }
  const verb = payload.result === "lost" ? "Lost" : "Won";
  if (againstNames.length === 0) {
    return `${verb} the battle.`;
  }
  if (withNames.length === 0) {
    return `${verb} the battle against ${againstNames.join(", ")}.`;
  }
  return `${verb} the battle with ${withNames.join(", ")} against ${againstNames.join(", ")}.`;
};

/** An ended battle's result changed in Settings (William, 29 Nov 2026): the server's own line. */
const resultChanged: LogFormatter = (log) =>
  stop(payloadOf<{ message?: string }>(log).message || "The battle's result was changed");

const exploration: LogFormatter = (log) => {
  const payload = payloadOf<BattleExplorationPayload>(log);
  const dice = Array.isArray(payload.dice)
    ? payload.dice
        .filter((value): value is number => Number.isFinite(Number(value)))
        .map((value) => Number(value))
    : [];
  const amount = Number(payload.amount);
  const found =
    Number.isFinite(amount) && amount > 0 && payload.resource
      ? `, finding ${amount} ${payload.resource}`
      : "";
  const rerolls = Array.isArray(payload.rerolls) ? payload.rerolls.length : 0;
  const rerolled =
    rerolls > 0 ? ` (rolled again ${rerolls === 1 ? "once" : `${rerolls} times`})` : "";
  const places = names(payload.places);
  const visited = places.length > 0 ? ` Places found: ${listed(places)}.` : "";
  const rolled = dice.length > 0 ? ` with ${listed(dice.map(String))}` : "";
  return `Explored${rolled}${rerolled}${found}.${visited}`;
};

/** What dead units took with them (pass 2 decision 7). */
const itemsLost: LogFormatter = (log) => {
  const units = (payloadOf<ItemsLostPayload>(log).units ?? [])
    .map((unit) => {
      const items = names(unit?.items);
      return unit?.unit_name && items.length > 0 ? `${unit.unit_name} (${items.join(", ")})` : null;
    })
    .filter((entry): entry is string => entry !== null);
  return units.length > 0
    ? `Lost with the dead: ${listed(units)}.`
    : "Items were lost with the dead.";
};

type MountsLostPayload = {
  mounts?: Array<{ unit_name?: string; mount?: string; roll?: number | null } | null>;
};

/** Mounts that died after the battle, their riders taken out (the bestiary rewrite, step 5). */
const mountsLost: LogFormatter = (log) => {
  const mounts = (payloadOf<MountsLostPayload>(log).mounts ?? [])
    .map((entry) => {
      if (!entry?.mount) return null;
      const rolled = typeof entry.roll === "number" ? ` (rolled ${entry.roll})` : "";
      return `${entry.unit_name ? `${entry.unit_name}'s ` : ""}${entry.mount}${rolled}`;
    })
    .filter((entry): entry is string => entry !== null);
  return mounts.length > 0
    ? `Mounts lost after the battle: ${listed(mounts)}.`
    : "Mounts were lost after the battle.";
};

/** Unusual numbers finalise went ahead with (decision 9). */
const warnings: LogFormatter = (log) => {
  const messages = (payloadOf<WarningsPayload>(log).warnings ?? [])
    .map((warning) => (typeof warning?.message === "string" ? warning.message.trim() : ""))
    .filter(Boolean);
  return messages.length > 0
    ? `Went ahead anyway: ${messages.map(stop).join(" ")}`
    : "Went ahead despite the warnings.";
};

const finds: LogFormatter = (log) => {
  const payload = payloadOf<BattleFindsPayload>(log);
  const goldCrowns = Number(payload.gold_crowns);
  const items = Array.isArray(payload.items)
    ? payload.items
        .map((entry) => (entry && typeof entry === "object" ? String(entry.name || "").trim() : ""))
        .filter((value): value is string => value.length > 0)
    : [];
  const hasGold = Number.isFinite(goldCrowns) && goldCrowns !== 0;
  // a sum lost or spent is negative (William, 7 Dec 2026)
  const verb = hasGold && goldCrowns < 0 ? "Lost" : "Found";
  const itemsText = items.length > 0 ? listed(items) : "";

  if (hasGold) {
    return (
      <span>
        {verb} {renderGoldBadge(Math.abs(goldCrowns))}{" "}
        {itemsText ? `${goldCrowns < 0 ? "and found" : "and"} ${itemsText} ` : ""}after the battle.
      </span>
    );
  }
  if (items.length > 0) {
    return `Found ${itemsText} after the battle.`;
  }
  return "Recorded the battle's finds.";
};

/** A battle's result, exploration and finds. */
export const BATTLE_FORMATTERS: Record<string, LogFormatter> = {
  "battle:complete": battleComplete,
  "battle:result_changed": resultChanged,
  "battle:exploration": exploration,
  "battle:finds": finds,
  "battle:items_lost": itemsLost,
  "battle:mounts_lost": mountsLost,
  "battle:warnings": warnings,
};
