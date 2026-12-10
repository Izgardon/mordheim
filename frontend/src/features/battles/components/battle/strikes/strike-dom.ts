import { whenAnimationEnds } from "@/lib/motion/play-once";
import { parseTimes } from "@/lib/motion/timing";

import { clip, type Box, type Viewport } from "./strike-geometry";

/**
 * The screen as a strike reads it: a card by its mark key (`data-strike-card`, on every kind of
 * battle card), a side's chip in the strip (`data-strike-side`), whether the reader is busy,
 * bringing a card into view, waiting out a closing sheet, and shaking what a blow lands on.
 */
const find = (attribute: string, value: string | null) =>
  value
    ? document.querySelector<HTMLElement>(`[${attribute}="${value.replace(/["\\]/g, "\\$&")}"]`)
    : null;

export const strikeCard = (markKey: string | null) => find("data-strike-card", markKey);
export const strikeSideChip = (side: string | null) => find("data-strike-side", side);

const rectOf = (el: Element): Box => {
  const { left, top, width, height } = el.getBoundingClientRect();
  return { left, top, width, height };
};

export const boxOf = (el: Element | null | undefined): Box | null => (el ? rectOf(el) : null);

/** Whether an element cuts off what overflows it: a scrolling column, the strip of chips. */
function clips(el: Element) {
  const { overflowX, overflowY } = window.getComputedStyle(el);
  return [overflowX, overflowY].some((value) => value && value !== "visible");
}

/**
 * The part of an element shown on the screen, inside the columns that scroll it (a card under the
 * strip, a chip scrolled along the strip), or null when none of it shows.
 */
export function shownBoxOf(el: Element | null | undefined): Box | null {
  if (!el) return null;
  let seen: Box | null = clip(rectOf(el), {
    left: 0,
    top: 0,
    width: window.innerWidth,
    height: window.innerHeight,
  });
  for (let node = el.parentElement; node && seen; node = node.parentElement) {
    if (node === document.body || node === document.documentElement) break;
    if (clips(node)) seen = clip(seen, rectOf(node));
  }
  return seen;
}

/** What a strike measures: the part shown, else all of it, so its way off the screen is known. */
export const seenBoxOf = (el: Element | null | undefined): Box | null =>
  el ? (shownBoxOf(el) ?? rectOf(el)) : null;

/** The stat line a fall cracks, else the card itself (a henchman's tile, a creature). */
export const crackBoxOf = (card: Element | null) =>
  seenBoxOf(card?.querySelector("[data-strike-part='stats']") ?? card);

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

/** The beat between a sheet gone (or a scroll stopped) and the strike: a motion token, 0 in jsdom. */
export const strikeBeatMs = () =>
  parseTimes(
    window.getComputedStyle(document.documentElement).getPropertyValue("--dur-plate-strike-beat")
  )[0] ?? 0;

/** How long a strike of the reader's own waits for his kill sheet to start closing. */
export const SHEET_WAIT_MS = 1200;

/** Then a short beat, so the eye is back on the screen before anything flies. */
export function afterBeat(done: () => void): () => void {
  const beat = strikeBeatMs();
  if (beat <= 0) {
    done();
    return () => undefined;
  }
  const timer = window.setTimeout(done, beat);
  return () => window.clearTimeout(timer);
}

const openSurface = () => document.querySelector("[data-surface][data-state='open']");
const closingSurface = () => document.querySelector("[data-surface][data-state='closed']");

/**
 * The reader's own strike waits for his kill sheet (William, 10 Dec 2026: "start a little after
 * the kill modal ends"): its answer comes in while the sheet is still open, so first for it to
 * start closing (or soon), then for its slide away to end, then a beat.
 */
export function afterOwnSheet(done: () => void): () => void {
  let stop: () => void = () => undefined;
  const closed = () => {
    const closing = closingSurface();
    stop = closing ? whenAnimationEnds(closing, () => (stop = afterBeat(done))) : afterBeat(done);
  };
  if (!openSurface()) {
    if (!closingSurface()) {
      done();
      return () => undefined;
    }
    closed();
    return () => stop();
  }
  const watch = new MutationObserver(() => {
    if (openSurface()) return;
    finish();
  });
  const timer = window.setTimeout(() => finish(), SHEET_WAIT_MS);
  function finish() {
    watch.disconnect();
    window.clearTimeout(timer);
    closed();
  }
  watch.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["data-state"],
  });
  return () => {
    watch.disconnect();
    window.clearTimeout(timer);
    stop();
  };
}

/**
 * Shakes what a blow lands on, the victim's card or his side's chip, for a moment as it lands
 * (`data-strike-shake`, styles/motion.css), and lets it go once still.
 */
export function shake(el: HTMLElement | null, lands: "flies" | "at-once"): () => void {
  if (!el) return () => undefined;
  el.setAttribute("data-strike-shake", lands);
  const release = () => el.removeAttribute("data-strike-shake");
  const stop = whenAnimationEnds(el, release);
  return () => {
    stop();
    release();
  };
}

/**
 * A falling model's stat line fades as his crack does, at the strike's end (`data-strike-fade`,
 * styles/motion.css), so the card settles into its out-of-action look with nothing jumping back.
 * Held faded until the strike lets go, when the line itself goes.
 */
export function fadeAtEnd(el: Element | null, lands: "flies" | "at-once"): () => void {
  if (!el) return () => undefined;
  el.setAttribute("data-strike-fade", lands);
  return () => el.removeAttribute("data-strike-fade");
}
