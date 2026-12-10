/**
 * Taps outside close one layer at a time (William, 10 Dec 2026, of a warband type's list open in
 * the New warband sheet: "there is no way to close it without closing the entire modal ... Can we
 * hierarchy the clicks"): a press outside an open dropdown list closes the list, and the dialog,
 * sheet or drawer around it stays until the next. Escape works the same way (`closeListFirst`).
 *
 * The list closes itself on the press (its field's blur, or its own outside listener), so by the
 * time the surface hears of the press (Radix's outside event, or the scrim's click once the touch
 * lifts) the list is gone; the list's `useFloating` claims the press as it goes down instead, and
 * the surface asks here whether the press it is handling was claimed.
 */

type Claim = { event: Event; at: number };

let claimed: Claim | null = null;

// every press starts unclaimed: registered on import, so before any list's own listener, which
// runs after it in the same capture phase and claims the press it closes on
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", () => (claimed = null), true);
}

/** A press outside an open list: it closes the list and nothing more. */
export function claimOutsidePress(event: Event) {
  claimed = { event, at: event.timeStamp };
}

/**
 * Whether this event closed a list: the claimed press itself (Radix passes it as the outside
 * event's `originalEvent`, a touch's too) or the click it ended in (the scrim's).
 */
export function closedAList(event: Event | null | undefined) {
  if (!claimed || !event) return false;
  return event === claimed.event || (event.type === "click" && event.timeStamp >= claimed.at);
}
