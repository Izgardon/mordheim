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
  // after the frame that lays out what opened, so a card that changes shape is measured as it is
  requestAnimationFrame(() => {
    const area = scroller(el);
    if (!area) return;
    const page = area === (document.scrollingElement ?? document.documentElement);
    const areaTop = page ? 0 : area.getBoundingClientRect().top;
    const top = area.scrollTop + el.getBoundingClientRect().top - areaTop - OPENED_GAP;
    area.scrollTo?.({ top: Math.max(0, top), behavior: still ? "auto" : "smooth" });
  });
}
