import { PHONE } from "./surface-context";

/** How far below the top of its scrolling area the opened thing comes to rest. */
export const OPENED_GAP = 8;

/** The nearest ancestor that scrolls (the page's scroll root, a sheet's body), else the document. */
function scroller(el: Element): Element | null {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const overflow = window.getComputedStyle(node).overflowY;
    if ((overflow === "auto" || overflow === "scroll") && node.scrollHeight > node.clientHeight)
      return node;
  }
  return document.scrollingElement ?? document.documentElement;
}

/** Sent to a fold that is shutting, to make it go at once (components/ui/fold.tsx). */
export const FOLD_SNAP = "fold-snap";

/**
 * Shuts at once the folds still shutting above `el`: opening a table's row shuts the one open
 * before it, and while that one shrank the page moved under the reader, then the scroll moved it
 * back (William, 9 Dec 2026: "it goes down then back up, can we just hold off scrolling til
 * ready"). Gone at once, the page holds still and the new row is measured where it will stand.
 */
function snapShutAbove(area: Element, el: Element) {
  const root = area === document.documentElement ? document : area;
  for (const fold of root.querySelectorAll('.motion-fold[data-fold="closing"]')) {
    const before = fold.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING;
    if (before && !fold.contains(el)) fold.dispatchEvent(new Event(FOLD_SNAP));
  }
}

/**
 * On a phone, brings the top of something just opened (a table's row, an open row's child, a unit
 * card, a settings section) to the top of the area it scrolls in, just under the top bar, so what
 * it opened reads from its start (William, 9 Dec 2026: "on mobile can we scroll so the top of that
 * element"). Measured from the scrolling area itself, so a bar above it that doesn't scroll is never
 * counted twice. The web leaves the page where it is. Smooth unless the reader asks for reduced motion.
 */
export function scrollOpenedToTop(el: Element | null | undefined) {
  if (!el || !window.matchMedia?.(PHONE).matches) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const area = scroller(el);
  if (!area) return;
  // where the reader sees it now, before anything above it goes
  const seen = el.getBoundingClientRect().top;
  snapShutAbove(area, el);
  // before the frame is drawn: first hold it where the reader saw it, whatever went above it (the
  // browser keeps the page still for some layouts and not others), then bring it up in one move
  requestAnimationFrame(() => {
    const drift = el.getBoundingClientRect().top - seen;
    if (drift) area.scrollTop += drift;
    const page = area === (document.scrollingElement ?? document.documentElement);
    const areaTop = page ? 0 : area.getBoundingClientRect().top;
    const top = area.scrollTop + el.getBoundingClientRect().top - areaTop - OPENED_GAP;
    area.scrollTo?.({ top: Math.max(0, top), behavior: still ? "auto" : "smooth" });
  });
}
