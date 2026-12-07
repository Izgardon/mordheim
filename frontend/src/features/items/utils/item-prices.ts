import type { AccessLine, Item, ItemAvailability, WeaponMaterial } from "../types/item-types";

/** "Common", or "Rare 9": a price row's rarity (null is Common). */
export const rarityLabel = (rarity: number | null | undefined) =>
  rarity == null ? "Common" : `Rare ${rarity}`;

export const isCommon = (rarity: number | null | undefined) => rarity == null;

type Price = Pick<ItemAvailability, "cost" | "dice" | "dice_multiplier" | "cost_note">;

/** "2D6", "D6×25": the dice a price adds ("" without any). */
export function diceLabel(row: Pick<ItemAvailability, "dice" | "dice_multiplier">) {
  if (!row.dice) return "";
  const dice = `${row.dice === 1 ? "" : row.dice}D6`;
  return row.dice_multiplier ? `${dice}×${row.dice_multiplier}` : dice;
}

/** A cost note short enough to stand beside the price in a list ("per pair", "1st free"). */
const SHORT_NOTE = 16;

/** A priced row's cost note too long for a list ("Gold is spent even on..."): the card shows it. */
export const longCostNote = (row: Price) =>
  row.cost != null && (row.cost_note ?? "").length > SHORT_NOTE ? row.cost_note : "";

/**
 * A price as the store and the cards show it: "15 gc", "25 + 2D6 gc", "200 + D6×25 gc", with a
 * short cost note ("per pair"); a row with no cost shows its note ("4 x Price"), else "-".
 */
export function priceLabel(row: Price | null | undefined) {
  if (!row) return "-";
  const dice = diceLabel(row);
  const base = row.cost == null ? null : dice ? `${row.cost} + ${dice} gc` : `${row.cost} gc`;
  const note = longCostNote(row) ? "" : row.cost_note;
  const parts = [base ?? (dice ? `${dice} gc` : ""), note].filter(Boolean);
  return parts.join(" · ") || "-";
}

/** What a rolled price comes to: the cost plus the pips, each worth the multiplier (or 1). */
export const rolledPrice = (row: Price, pips: number) =>
  (row.cost ?? 0) + pips * (row.dice_multiplier ?? 1);

/**
 * What a weapon made of a material costs (weapon materials): the server's own price for the row
 * (`item.material_prices`), which is what the store shows and what a purchase is charged. A row
 * with dice carries none, because its price isn't known until they are rolled, so the material's
 * stated shape applies to the rolled price, as `rolledPrice` applies the row's stated dice; the
 * server still derives what it charges from the roll it is sent.
 */
export function materialPrice(
  item: Pick<Item, "material_prices">,
  row: Price & Pick<ItemAvailability, "id">,
  material: Pick<WeaponMaterial, "slug" | "multiplier" | "addition"> | null,
  pips: number | null = null
) {
  const base = pips == null ? (row.cost ?? 0) : rolledPrice(row, pips);
  if (!material) return base;
  const sent = item.material_prices?.[String(row.id)]?.[material.slug];
  if (sent != null && pips == null) return sent;
  return material.multiplier != null ? base * material.multiplier : base + (material.addition ?? 0);
}

/**
 * Each line's name, a type's with its source code where another line of the list has its name
 * ("Norse Explorers (BTB)", "Norse Explorers (TC13)"), as the type picker tells them apart.
 */
export function lineNames(lines: Pick<AccessLine, "name" | "source_code">[]) {
  const count = new Map<string, number>();
  lines.forEach((line) => count.set(line.name, (count.get(line.name) ?? 0) + 1));
  return lines.map((line) =>
    (count.get(line.name) ?? 0) > 1 && line.source_code
      ? `${line.name} (${line.source_code})`
      : line.name
  );
}

/**
 * Who may buy a price row (or hire, or learn): "Everyone except Dark Elves", "For Skaven,
 * Lizardmen", "For Humans, not Witch Hunters", or nothing for everyone (William, 7 Dec 2026: "does
 * not need to say 'for everyone' that can be removed").
 */
export function whoLine(list: { for_everyone: boolean; warbands: AccessLine[] }) {
  const named = lineNames(list.warbands);
  const names = (excluded: boolean) =>
    named.filter((_, index) => list.warbands[index].excluded === excluded).join(", ");
  const included = names(false);
  const excluded = names(true);
  if (list.for_everyone) {
    return excluded ? `Everyone except ${excluded}` : "";
  }
  if (!included) return "Not available for anyone";
  return excluded ? `For ${included}, not ${excluded}` : `For ${included}`;
}
