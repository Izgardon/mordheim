import { useMemo } from "react";

import type { Setting } from "@/features/campaigns/types/campaign-types";
import {
  ALL_SETTINGS,
  inPlayOnly,
  settingFilterKey,
  settingFilterOptions,
  settingShortName,
} from "@/features/reference/in-play";
import { byNumber } from "@/features/reference/list-sort";
import { useOwnWords } from "@/features/reference/own-words";
import type { SortOption } from "@/features/reference/SortMenu";
import { matchesSearchQuery } from "@/lib/matches-search-query";

import {
  STORE_CATEGORIES,
  itemName,
  searchWords,
  storeCategory,
  type StoreCategory,
} from "../store/store-items";
import type { Item, ItemAvailability, ItemOffer } from "../types/item-types";
import { isSold } from "../utils/item-listing";

/** A Wargear row: the item, the price row the warband sees, its offer, and why it can't usually. */
export type WargearRowData = {
  item: Item;
  availability: ItemAvailability | null;
  offer?: ItemOffer;
  warning: string;
  /** Its setting as the column and the card name it ("Mordheim", "Sartosa"), empty for none. */
  settingName: string;
};

export type WargearSort = "name" | "cost" | "-cost" | "rarity" | "-rarity";

/** Wargear's orders (William, 26 Nov 2026: "wargear doesn't need type or range"). */
export const WARGEAR_SORTS: SortOption<WargearSort>[] = [
  { id: "name", label: "Name" },
  { id: "cost", label: "Cost: low to high" },
  { id: "-cost", label: "Cost: high to low" },
  { id: "rarity", label: "Rarity: common first" },
  // William, 7 Dec 2026: "i cant sort by rarity downwards"
  { id: "-rarity", label: "Rarity: rarest first" },
];

/** The price row's gold (dice left out), none for an item with no price. */
const costOf = (row: WargearRowData) => (row.availability ? (row.availability.cost ?? 0) : null);

/** Common first, then by its rarity, the rarest last; an item with no price after them. */
const rarityOf = (row: WargearRowData) =>
  row.availability ? (row.availability.rarity ?? 0) : null;

const ORDERS: Record<
  Exclude<WargearSort, "name">,
  (a: WargearRowData, b: WargearRowData) => number
> = {
  cost: byNumber(costOf),
  "-cost": byNumber(costOf, true),
  rarity: byNumber(rarityOf),
  "-rarity": byNumber(rarityOf, true),
};

type WargearFilters = {
  items: Item[];
  settings: Map<number, Setting>;
  /** The warband's offers (who-can/), or none without a warband. */
  offers: Map<number, ItemOffer> | null;
  warbandName: string | null;
  onlyMine: boolean;
  query: string;
  category: StoreCategory;
  setting: string;
  sort: WargearSort;
  openId: string | null;
};

/**
 * Wargear's rows and filters: the items in play in the campaign (`inPlayOnly`) that the shop sells (an unsold
 * beast's item lives on the Bestiary page only: William, 25 Nov 2026), each with the price
 * row the warband sees (the server's), the rows searched, kind and setting counts (Mordheim's
 * grades as one), and the summary line.
 */
export function useWargearRows(filters: WargearFilters) {
  const { items, settings, offers, onlyMine, query, category, setting, sort, openId } = filters;
  const words = useOwnWords();
  const all = useMemo<WargearRowData[]>(
    () =>
      inPlayOnly(items)
        .filter(isSold)
        .sort((a, b) => itemName(a).localeCompare(itemName(b)))
        .map((item) => {
          const offer = offers ? offers.get(item.id) : undefined;
          const rows = item.availabilities ?? [];
          const availability =
            rows.find((row) => row.id === offer?.availability_id) ?? rows[0] ?? null;
          const warning = offer && !offer.can_buy ? offer.reason : "";
          const settingName = settingShortName(item.setting_id, settings);
          return { item, availability, offer, warning, settingName };
        }),
    [items, offers, settings]
  );
  const searched = all.filter(
    ({ item, warning }) =>
      (!offers || !onlyMine || !warning) &&
      (setting === ALL_SETTINGS || settingFilterKey(item.setting_id, settings) === setting) &&
      matchesSearchQuery(query, ...searchWords(item))
  );
  const kept = all.filter(
    (row) =>
      String(row.item.id) === openId ||
      (searched.includes(row) && (category === "all" || storeCategory(row.item) === category))
  );
  // the rows are by name, which a stable sort keeps among equals
  const rows = sort === "name" ? kept : [...kept].sort(ORDERS[sort]);
  const counts = STORE_CATEGORIES.map((entry) => ({
    ...entry,
    count:
      entry.id === "all"
        ? searched.length
        : searched.filter((row) => storeCategory(row.item) === entry.id).length,
  }));
  const settingOptions = settingFilterOptions(
    all.map(({ item }) => item.setting_id),
    settings,
    words.Place
  );
  const restricted = rows.filter((row) => row.warning).length;
  const name = filters.warbandName;
  const counted = `${rows.length} ${rows.length === 1 ? "item" : "items"}`;
  // "128 items The Black Eagles can buy", not "128 items shown, what The Black Eagles can buy"
  const summary =
    name && onlyMine
      ? `${counted} ${name} can buy`
      : `${counted} shown${name && restricted ? `, ${restricted} not usually available` : ""}`;
  return { rows, counts, settingOptions, summary };
}
