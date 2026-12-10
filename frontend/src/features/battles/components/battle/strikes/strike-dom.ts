import { whenAnimationEnds } from "@/lib/motion/play-once";

import type { Box, Viewport } from "./strike-geometry";

/**
 * The screen as a strike reads it: a card by its mark key (`data-strike-card`, on every kind of
 * battle card), a side's chip in the strip (`data-strike-side`), whether the reader is busy, and
 * bringing a card into view.
 */
const find = (attribute: string, value: string | null) =>
  value
    ? document.querySelector<HTMLElement>(`[${attribute}="${value.replace(/["\\]/g, "\\$&")}"]`)
    : null;

export const strikeCard = (markKey: string | null) => find("data-strike-card", markKey);
export const strikeSideChip = (side: string | null) => find("data-strike-side", side);

export const boxOf = (el: Element | null | undefined): Box | null => {
  if (!el) return null;
  const { left, top, width, height } = el.getBoundingClientRect();
  return { left, top, width, height };
};

/** The stat line a fall cracks, else the card itself (a henchman's tile, a creature). */
export const crackBoxOf = (card: Element | null) =>
  boxOf(card?.querySelector("[data-strike-part='stats']") ?? card);

export const viewport = (): Viewport => ({ width: window.innerWidth, height: window.innerHeight });

export const prefersStill = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/** Typing in a field, or a sheet, drawer or modal open: the screen isn't moved under him. */
export function readerBusy() {
  const active = document.activeElement;
  const typing = active?.matches?.("input, textarea, select, [contenteditable='true']") ?? false;
  return typing || document.querySelector("[data-surface][data-state='open']") !== null;
}

/** How long a smooth scroll may take before the strike plays anyway. */
export const SCROLL_WAIT_MS = 700;

/** What scrolls the card: its nearest scrolling ancestor (the phone's battle column), else the page. */
function scrollerOf(el: Element): EventTarget {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const overflow = window.getComputedStyle(node).overflowY;
    if (overflow === "auto" || overflow === "scroll") return node;
  }
  return window;
}

/** Brings a card to the middle of its scrolling area, then calls `done` once it stops (or soon). */
export function scrollToCard(card: HTMLElement, done: () => void): () => void {
  const scroller = scrollerOf(card);
  let finished = false;
  const stop = () => {
    finished = true;
    window.clearTimeout(timer);
    scroller.removeEventListener("scrollend", finish);
  };
  function finish() {
    if (finished) return;
    stop();
    done();
  }
  const timer = window.setTimeout(finish, SCROLL_WAIT_MS);
  scroller.addEventListener("scrollend", finish);
  card.scrollIntoView?.({ behavior: "smooth", block: "center" });
  return stop;
}

/** Waits for a sheet still going (the kill sheet as it closes), so nothing plays under it. */
export function afterClosingSurfaces(done: () => void): () => void {
  const closing = document.querySelector("[data-surface][data-state='closed']");
  if (closing) return whenAnimationEnds(closing, done);
  done();
  return () => undefined;
}
