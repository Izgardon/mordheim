import { useState, type ReactNode } from "react";

import { useTabScroll } from "@/lib/use-tab-scroll";
import { cn } from "@/lib/utils";

const TABS = ["Roster", "Treasury", "Battles", "Backstory", "Fallen", "Log"] as const;
export type WarbandTab = (typeof TABS)[number];

/**
 * The warband page's tabs (design E): Roster, Treasury, Battles (William, 29 Nov 2026), Backstory,
 * Fallen and Log (William, 2 Dec 2026: "Fallen tab should be before log"; a workshop's warband
 * has no Treasury, Battles, Fallen or Log), each rendered here. A tab change keeps the tab bar at
 * the top of the screen, never the page's top (`useTabScroll`); `show` changes it from inside a
 * tab (the Gold window's Treasury link), landing the bar there.
 */
export default function WarbandTabs({
  render,
  tabs: shown = TABS,
}: {
  render: (tab: WarbandTab, show: (tab: WarbandTab) => void) => ReactNode;
  /** The tabs it has (a workshop's warband: Roster and Backstory); every tab by default. */
  tabs?: readonly WarbandTab[];
}) {
  const [tab, setTab] = useState<WarbandTab>("Roster");
  const tabs = useTabScroll();
  const show = (name: WarbandTab) => {
    tabs.reveal();
    setTab(name);
  };
  return (
    <>
      <div
        ref={tabs.barRef}
        role="tablist"
        aria-label="Warband"
        className="scrollbar-hidden flex gap-7 overflow-x-auto border-b border-line max-[960px]:gap-4"
      >
        {shown.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={tab === name}
            onClick={() => {
              tabs.pick();
              setTab(name);
            }}
            className={cn(
              "-mb-px shrink-0 border-b-2 py-2.5 text-sm font-semibold",
              tab === name
                ? "border-primary text-head"
                : "border-transparent text-faint hover:text-text2"
            )}
          >
            {name}
          </button>
        ))}
      </div>
      {render(tab, show)}
    </>
  );
}
