/**
 * Where the dice land: over the page the reader can still see. A drawer open on the right (the web's
 * dice panel) leaves the dice the page to its left, and a bottom sheet (a phone's) the page above
 * it, so the roll is never thrown over the roller it came from; a centred dialog, or a panel that
 * leaves too little room, gets the whole screen.
 */
type Box = { left: number; top: number };
export type Insets = { right: number; bottom: number };

const ROOM = 280;

export function freeInsets(view: { width: number; height: number }, panel: Box | null): Insets {
  if (!panel) return { right: 0, bottom: 0 };
  if (panel.left >= Math.max(ROOM, view.width * 0.35)) {
    return { right: view.width - panel.left, bottom: 0 };
  }
  if (panel.top >= Math.max(ROOM, view.height * 0.3)) {
    return { right: 0, bottom: view.height - panel.top };
  }
  return { right: 0, bottom: 0 };
}

/** The topmost open dialog's box (Radix marks its content `role="dialog"`, `data-state="open"`). */
export function openPanel(): Box | null {
  const open = document.querySelectorAll<HTMLElement>('[role="dialog"][data-state="open"]');
  const top = open[open.length - 1];
  if (!top) return null;
  const { left, top: y } = top.getBoundingClientRect();
  return { left, top: y };
}
