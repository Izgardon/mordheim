import { useState } from "react";
import { X } from "lucide-react";

import { NumberInput } from "@/components/ui/number-input";
import { IconButton } from "@/components/ui/icon-button";
import { ItemKindIcon } from "@/components/ui/game-icons";
import { SearchCombobox } from "@/components/ui/search-select";
import { getItemAvailabilityCostLabel } from "@/features/battles/components/postbattle/find-items";
import type { PostbattleDraft } from "@/features/battles/hooks/usePostbattleDraft";
import { useFindItemSearch } from "@/features/battles/hooks/useFindItemSearch";
import { itemKind, itemSubtype } from "@/features/items/item-kind";

/**
 * Finds (design E's Explore tab): gold crowns and the items found in the battle, kept with the
 * draft and handed to the warband (the gold) and the stash (the items) when Next leaves the
 * Explore step. `settled`: they have been handed over, so they are read-only here (William,
 * 18 Nov 2026, "lock the item and gold section"); the server refuses a change to them.
 */
export default function FindsCard({
  campaignId,
  drafting,
  isMobile,
  settled = false,
}: {
  campaignId: number;
  drafting: PostbattleDraft;
  isMobile: boolean;
  settled?: boolean;
}) {
  const finds = useFindItemSearch({ campaignId, drafting });
  const draft = drafting.draft;
  const stored = draft?.finds.gold_crowns ?? 0;
  const [gold, setGold] = useState<string | null>(null);
  if (!draft) return null;
  const commit = () => {
    if (gold === null) return;
    // a sum lost or spent is negative (William, 7 Dec 2026: "we should allow negative gold here")
    finds.commitGold(Math.trunc(Number(gold) || 0));
    setGold(null);
  };
  const items = finds.catalogue.data;
  if (settled) {
    return (
      <article className="flex flex-col gap-2 border border-border bg-surface p-[18px]">
        <h2 className="m-0 font-display text-[19px] font-semibold text-head">Finds</h2>
        <p className="m-0 font-mono text-sm text-ink">
          {stored} gc
          {draft.finds.items.length
            ? ` · ${draft.finds.items.map((item) => item.name).join(", ")}`
            : ""}
        </p>
      </article>
    );
  }

  const label = "text-xs font-bold text-muted-foreground";
  const goldLabel = <span className={label}>Gold crowns</span>;
  const goldField = (
    <span className="flex items-center gap-2">
      <NumberInput
        compact
        // the items search's height, beside it on the web
        inputSize="sm"
        aria-label="Gold crowns found"
        className="w-28 font-mono"
        value={gold ?? String(stored)}
        onChange={(event) => setGold(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => (event.key === "Enter" ? commit() : undefined)}
      />
      <span className="text-sm font-semibold text-faint">gc</span>
    </span>
  );
  const itemsLabel = <span className={label}>Items found</span>;
  const itemsField = (
    <div onFocus={() => finds.setIsOpen(true)}>
      <SearchCombobox
        label="Search for an item found"
        placeholder="Search items"
        emptyText="No item by that name."
        loading={finds.catalogue.isLoading}
        options={items.map((item) => ({
          id: item.id,
          title: item.name,
          subtitle: `${itemSubtype(item)} · ${getItemAvailabilityCostLabel(item)}`,
          icon: <ItemKindIcon kind={itemKind(item)} className="text-accent-text" />,
        }))}
        onPick={(option) => {
          const item = items.find((entry) => entry.id === option.id);
          if (item) finds.addItem(item);
        }}
      />
    </div>
  );
  const itemsList = draft.finds.items.length ? (
    <ul className="flex flex-wrap gap-1.5 pt-1">
      {draft.finds.items.map((item, index) => (
        <li
          key={`${item.item_id}-${index}`}
          className="flex min-h-9 items-center gap-1 border border-border bg-page pl-3 text-[13px] font-semibold text-ink"
        >
          {item.name}
          <IconButton
            look="plain"
            aria-label={`Remove ${item.name}`}
            className="h-8 w-8"
            onClick={() => finds.removeItem(index)}
          >
            <X aria-hidden="true" />
          </IconButton>
        </li>
      ))}
    </ul>
  ) : (
    <span className="pt-1 text-xs text-muted-foreground">No items found yet.</span>
  );

  return (
    <article className="flex flex-col gap-3 border border-border bg-surface p-[18px]">
      <h2 className="m-0 font-display text-[19px] font-semibold text-head">Finds</h2>
      {isMobile ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            {goldLabel}
            {goldField}
          </div>
          <div className="flex min-w-0 flex-col gap-1">
            {itemsLabel}
            {itemsField}
            {itemsList}
          </div>
        </div>
      ) : (
        // the web lines the two fields up on one row, centred on each other (William, 7 Dec 2026:
        // "web can we center the items found input with the gold crowns in exploration")
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1">
          {goldLabel}
          {itemsLabel}
          {goldField}
          {itemsField}
          <span />
          {itemsList}
        </div>
      )}
    </article>
  );
}
