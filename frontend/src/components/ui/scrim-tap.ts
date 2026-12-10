import type { MouseEvent } from "react";

import { closedAList } from "./outside-press";

/**
 * The scrim's click: it closes the dialog, sheet or drawer and goes no further (William, 7 Dec
 * 2026: "make first click on mobile outside of modal just close it"). Radix gives the scrim
 * `pointer-events: auto` whatever its class says, so a tap outside lands on it, and React carries
 * its click out of the portal to whatever holds the dialog: an open unit card's head folded under a
 * medal's sheet. A mouse's pointerdown has closed it already; a touch closes on its click, which
 * this stops before Radix sees it, so `close` runs while it is still open. A tap that closed an open
 * dropdown list closes only that (`closedAList`).
 */
export function scrimTap(close: () => void) {
  return (event: MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    if (closedAList(event.nativeEvent)) return;
    if (event.currentTarget.dataset.state === "open") close();
  };
}

/**
 * The scrim's mousedown moves no focus: a question a tap outside raises ("Discard your changes?")
 * keeps its safe answer focused rather than losing it to the page's body.
 */
export function scrimPress(event: MouseEvent<HTMLElement>) {
  event.preventDefault();
}
