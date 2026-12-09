import { useLayoutEffect, useRef, type RefObject } from "react";

import { playOnce } from "@/lib/motion/play-once";

/**
 * How far the selected tab's ember must start from to look as if it travelled from the tab left:
 * the two tabs' left edges apart (every tab sets its ember the same way in from its edge). None
 * the first time, or when the same tab stays picked.
 */
export function travelFrom(
  previous: { tab: Element; left: number } | null,
  now: { tab: Element; left: number }
): number | null {
  if (!previous || previous.tab === now.tab) return null;
  const distance = previous.left - now.left;
  return distance === 0 ? null : distance;
}

/**
 * The selected tab's ember travels from the tab left to the one picked (styles/motion.css's
 * `plate-travel`): measured only when the picked tab changes, then a transform alone.
 */
export function useGemTravel(list: RefObject<HTMLDivElement | null>) {
  const last = useRef<Element | null>(null);
  useLayoutEffect(() => {
    const el = list.current;
    const tab = el?.querySelector('[role="tab"][aria-selected="true"]') ?? null;
    const previous = last.current;
    last.current = tab;
    if (!tab || !previous || previous === tab || !previous.isConnected) return;
    const gem = tab.querySelector<SVGElement>("[data-gem]");
    if (!gem) return;
    const distance = travelFrom(
      { tab: previous, left: previous.getBoundingClientRect().left },
      { tab, left: tab.getBoundingClientRect().left }
    );
    if (distance === null) return;
    gem.style.setProperty("--plate-travel-from", `${distance}px`);
    playOnce(gem, "data-plate-travel");
  });
}
