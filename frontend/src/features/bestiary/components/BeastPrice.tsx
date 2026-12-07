import { isCommon, priceLabel, rarityLabel } from "@/features/items/utils/item-prices";
import { PriceRarity, RarityTag } from "@/features/reference/ReferenceList";

import type { BestiaryEntrySummary } from "../types/bestiary-types";

/** What a row says of a beast the store has no price for. */
const unpriced = (entry: BestiaryEntrySummary) =>
  entry.available_in_shop ? "No price yet" : "Not sold";

/**
 * The store's price, rarity and whether it is rare, as a Wargear row reads them (the first price
 * standing for the rest; who may buy it is in the open row), or null when it has none.
 */
function storePrice(entry: BestiaryEntrySummary) {
  const price = entry.available_in_shop ? entry.item?.availabilities?.[0] : undefined;
  if (!price) return null;
  return {
    price: priceLabel(price),
    rarity: rarityLabel(price.rarity),
    rare: !isCommon(price.rarity),
  };
}

const Unpriced = ({ entry }: { entry: BestiaryEntrySummary }) => (
  <span className="text-[13px] font-normal text-muted-foreground">{unpriced(entry)}</span>
);

/** A phone row's price over its rarity, so a list sorted by cost shows the cost. */
export default function BeastPrice({ entry }: { entry: BestiaryEntrySummary }) {
  const shop = storePrice(entry);
  return shop ? <PriceRarity {...shop} /> : <Unpriced entry={entry} />;
}

/** The web's Price and Rarity cells, each on the row's one line, as Wargear's are. */
export function beastPriceCells(entry: BestiaryEntrySummary) {
  const shop = storePrice(entry);
  return [
    shop ? <span key="price">{shop.price}</span> : <Unpriced key="price" entry={entry} />,
    shop ? <RarityTag key="rarity" rarity={shop.rarity} rare={shop.rare} /> : <span key="rarity" />,
  ];
}
