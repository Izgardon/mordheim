import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { GameIcon, type GameIconName } from "@/components/ui/game-icons";
import { MoreMenu, type MoreMenuEntry } from "@/components/ui/more-menu";
import { TitleRule } from "@/components/ui/section-title";
import { useMediaQuery } from "@/lib/use-media-query";

export type WarbandPanel = "store" | "stash" | "locations" | "loadout" | "hire";

type WarbandHeaderProps = {
  kicker: string;
  name: string;
  stashCount: number;
  showLocations: boolean;
  onOpen: (panel: WarbandPanel) => void;
  menu: MoreMenuEntry[];
  /** Before the buttons: a workshop's share code with Copy. */
  code?: ReactNode;
  /** Its heraldry (`WarbandBanner`): hung beside the title, small on a phone. */
  banner?: ReactNode;
};

const PANEL_BUTTONS: { panel: WarbandPanel; label: string; icon: GameIconName }[] = [
  { panel: "store", label: "Store", icon: "store" },
  { panel: "stash", label: "Stash", icon: "stash" },
  { panel: "locations", label: "Trade locations", icon: "locations" },
];

/** The warband's name and kicker, the Store, Stash and Trade locations buttons, and the ⋯ menu. */
export default function WarbandHeader(props: WarbandHeaderProps) {
  const isMobile = useMediaQuery("(max-width: 960px)");
  const buttons = PANEL_BUTTONS.filter(
    (button) => button.panel !== "locations" || props.showLocations
  );
  const panelButton = (button: (typeof PANEL_BUTTONS)[number]) => (
    <Button
      key={button.panel}
      variant="secondary"
      size="lg"
      className={isMobile ? "w-full min-w-0 px-3" : "min-w-[140px]"}
      onClick={() => props.onOpen(button.panel)}
    >
      <GameIcon name={button.icon} className="h-5 w-5 text-accent-text" />
      {button.label}
      {button.panel === "stash" && props.stashCount ? (
        <span className="font-mono text-xs text-accent-text">{props.stashCount}</span>
      ) : null}
    </Button>
  );
  const more = <MoreMenu label="More warband actions" entries={props.menu} />;
  const panels = buttons.filter((button) => button.panel !== "locations");
  const locations = buttons.filter((button) => button.panel === "locations");

  return (
    <header className="flex flex-wrap items-end justify-between gap-5">
      {/* the warband's identity: its banner hung to the left of the title, from above the title's
          line on the web and small on a phone (William, 6 Dec 2026: "can the banner be vertical on
          mobile too just short and to the left of the title"), the title wrapping beside it */}
      <div className="flex min-w-0 items-end gap-5 max-[960px]:w-full max-[960px]:items-start max-[960px]:gap-3">
        {props.banner}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-brass max-[960px]:text-[10px] max-[960px]:tracking-[0.16em]">
            {props.kicker}
          </span>
          <h1 className="break-words font-display text-[26px] font-bold leading-tight text-head min-[960px]:text-[40px]">
            {props.name}
          </h1>
          <TitleRule />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 max-[960px]:w-full">
        {/* on a phone, a line of its own above the buttons */}
        {props.code ? <div className="flex max-[960px]:basis-full">{props.code}</div> : null}
        {isMobile ? (
          // ⋯ comes last (William, 9 Dec 2026: "can the 3 dot button be the last thing in the
          // order"): Store and Stash share a row, then Trade locations with ⋯ after it; with no
          // Trade locations, ⋯ ends Store and Stash's row
          locations.length ? (
            <>
              <div className="grid w-full grid-cols-2 gap-2">{panels.map(panelButton)}</div>
              <div className="grid w-full grid-cols-[1fr_auto] gap-2">
                {locations.map(panelButton)}
                {more}
              </div>
            </>
          ) : (
            <div className="grid w-full grid-cols-[1fr_1fr_auto] gap-2">
              {panels.map(panelButton)}
              {more}
            </div>
          )
        ) : (
          <>
            {buttons.map(panelButton)}
            {more}
          </>
        )}
      </div>
    </header>
  );
}
