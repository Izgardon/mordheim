import { useState, type ReactNode } from "react";

import { Tab, TabList } from "@/components/ui/tabs";
import { useTabScroll } from "@/lib/use-tab-scroll";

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
      <TabList ref={tabs.barRef} aria-label="Warband" className="scrollbar-hidden overflow-x-auto">
        {shown.map((name) => (
          <Tab
            key={name}
            selected={tab === name}
            onClick={() => {
              tabs.pick();
              setTab(name);
            }}
          >
            {name}
          </Tab>
        ))}
      </TabList>
      {render(tab, show)}
    </>
  );
}
