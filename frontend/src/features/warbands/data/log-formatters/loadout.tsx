import { payloadOf, renderGoldBadge, type LogFormatter } from "./badges";

import type { WarbandLog } from "../../types/warband-types";

type LoadoutItemPayload = {
  hero?: string;
  warband?: string;
  item?: string;
  quantity?: number;
  price?: number;
  reason?: string;
};

/**
 * "Bought Sword for Aldric (10 gc).", "Bought Lantern for the stash (10 gc)."; an item that cost
 * nothing was given: "Gave Dagger to Aldric." with its reason, when it has one.
 */
const formatLoadoutItem = (log: WarbandLog, { stash = false }: { stash?: boolean } = {}) => {
  const payload = payloadOf<LoadoutItemPayload>(log);
  const unit = payload.hero || payload.warband || "the warband";
  const quantity = Number(payload.quantity ?? 1);
  const itemName = payload.item || "an item";
  const itemLabel =
    Number.isFinite(quantity) && quantity > 1 ? `${itemName} ×${quantity}` : itemName;
  const itemPrice = Number(payload.price ?? 0);
  const reason = typeof payload.reason === "string" ? payload.reason.trim() : "";

  if (Number.isFinite(itemPrice) && itemPrice > 0) {
    return (
      <span>
        Bought {itemLabel} for {stash ? "the stash" : unit} ({renderGoldBadge(itemPrice)}).
      </span>
    );
  }
  const given = stash ? `Added ${itemLabel} to the stash` : `Gave ${itemLabel} to ${unit}`;
  return `${given}${reason ? ` (${reason})` : ""}.`;
};

/** Items bought or given to a unit or the stash. */
export const LOADOUT_FORMATTERS: Record<string, LogFormatter> = {
  "loadout:hero_item": (log) => formatLoadoutItem(log),
  "loadout:henchmen_item": (log) => formatLoadoutItem(log),
  "loadout:stash_item": (log) => formatLoadoutItem(log, { stash: true }),
  "loadout:hireling_item": (log) => formatLoadoutItem(log),
};
