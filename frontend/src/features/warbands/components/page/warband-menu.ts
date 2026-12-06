import type { MoreMenuEntry } from "@/components/ui/more-menu";

type MenuFacts = {
  trade: boolean;
  link?: string | null;
  /** A workshop warband its player may edit: its own Settings. */
  settings: boolean;
  /** My own campaign warband: it copies into my workshop. */
  copy: boolean;
  copying: boolean;
};

type MenuActions = {
  onTrade: () => void;
  onSettings: () => void;
  onPrint: () => void;
  onCopy: () => void;
};

/** The warband page's ⋯ menu: trade, its sheet link, a workshop's Settings, Print and Copy. */
export function warbandMenu(facts: MenuFacts, actions: MenuActions): MoreMenuEntry[] {
  return [
    ...(facts.trade ? [{ label: "Trade with a player", onSelect: actions.onTrade }] : []),
    ...(facts.link ? [{ label: "Warband sheet", href: facts.link }] : []),
    ...(facts.settings ? [{ label: "Settings", onSelect: actions.onSettings }] : []),
    // the printable roster (feature idea 3), which prints itself once it has loaded
    { label: "Print", onSelect: actions.onPrint },
    // my own warband in a campaign (archived too) copies into my workshop
    ...(facts.copy
      ? [{ label: "Copy to my workshop", onSelect: actions.onCopy, disabled: facts.copying }]
      : []),
  ];
}
