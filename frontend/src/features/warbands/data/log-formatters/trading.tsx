import { listed, payloadOf, renderDiceBadge, type LogFormatter } from "./badges";

type RarityRollPayload = {
  hero?: string;
  item?: string;
  rarity?: number | string;
  roll?: number;
  modifier?: number;
  reason?: string;
  success?: boolean;
};

type DiceRollPayload = {
  warband?: string;
  dice?: string;
  rolls?: number[];
  total?: number;
  reason?: string;
};

/** A hero's search for a rare item: the roll, its modifier and reason, and whether it found it. */
const rarityRoll: LogFormatter = (log) => {
  const payload = payloadOf<RarityRollPayload>(log);
  const heroName = payload.hero || "A hero";
  const itemName = payload.item || "an item";
  const rarityLabel = payload.rarity === 2 ? "Common" : String(payload.rarity ?? "?");
  const rollValue = payload.roll ?? "-";
  const modifierRaw = payload.modifier ?? 0;
  const modifierValue = Number(modifierRaw);
  const hasModifier = Number.isFinite(modifierValue) && modifierValue !== 0;
  const modifierText = hasModifier
    ? modifierValue >= 0
      ? `+${modifierValue}`
      : `-${Math.abs(modifierValue)}`
    : "";
  const rawReason = typeof payload.reason === "string" ? payload.reason.trim() : "";
  const cleanedReason = rawReason && rawReason !== "No modifier" ? rawReason : "";
  const reasonSuffix = cleanedReason ? ` (${cleanedReason})` : "";
  const outcome =
    payload.success === undefined
      ? "."
      : payload.success
        ? ", and found it."
        : ", but didn't find it.";

  return (
    <span>
      {heroName} searched for {itemName} (
      {rarityLabel === "Common" ? "Common" : `Rare ${rarityLabel}`}
      ), rolling {rollValue} on {renderDiceBadge("2D6")}
      {hasModifier ? ` ${modifierText}` : ""}
      {reasonSuffix}
      {outcome}
    </span>
  );
};

type VisitPayload = { location?: string; heroes?: string[] };

/** Heroes sent to one of the campaign's locations (their trading actions spent where it takes them). */
const locationVisit: LogFormatter = (log) => {
  const payload = payloadOf<VisitPayload>(log);
  const heroes = Array.isArray(payload.heroes) ? payload.heroes : [];
  return (
    <span>
      {listed(heroes) || "Nobody"} visited {payload.location || "a location"}.
    </span>
  );
};

/** A roll of the warband's dice roller (the campaign dice log and custom trading rolls). */
export const diceRoll: LogFormatter = (log) => {
  const payload = payloadOf<DiceRollPayload>(log);
  const warbandName = payload.warband || "The warband";
  const stored = String(payload.dice || "Dice").toUpperCase();
  const rollsRaw = Array.isArray(payload.rolls) ? payload.rolls : [];
  const rolls = rollsRaw
    .map((value) => Number(value))
    .filter((value): value is number => Number.isFinite(value));
  const computedTotal = rolls.reduce((sum, value) => sum + value, 0);
  const payloadTotal = Number(payload.total);
  const total = Number.isFinite(payloadTotal) ? payloadTotal : computedTotal;
  const reason = typeof payload.reason === "string" ? payload.reason.trim() : "";
  const reasonSuffix = reason ? ` for ${reason}` : "";
  const each = rolls.length > 1 ? ` (${rolls.join(" + ")})` : "";
  // two D6 stored as "d6" read "2D6"
  const diceLabel = /^D/.test(stored) && rolls.length > 1 ? `${rolls.length}${stored}` : stored;

  return (
    <span>
      {warbandName} rolled {rolls.length || Number.isFinite(payloadTotal) ? total : "-"} on{" "}
      {renderDiceBadge(diceLabel)}
      {each}
      {reasonSuffix}.
    </span>
  );
};

/** Trading actions, location visits and dice rolls. */
export const TRADING_FORMATTERS: Record<string, LogFormatter> = {
  "trading_action:rarity roll": rarityRoll,
  "trading_action:custom_dice_roll": diceRoll,
  "dice_roll:dice_roll": diceRoll,
  "location:visit": locationVisit,
};
