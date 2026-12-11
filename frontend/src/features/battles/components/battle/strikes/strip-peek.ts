import { whenAnimationEnds } from "@/lib/motion/play-once";

import { boxOf, shownBoxOf } from "./strike-dom";

/**
 * The phone's side strip scrolls away with the battle column, and peeks back in for a strike
 * (William, 11 Dec 2026: "when logging a kill/getting killed we make it appear briefly even if
 * scrolled just for that animation"): `data-strip-peek` holds it at the column's top (sticky, so
 * nothing under it moves) and slides it in (styles/motion.css), the strike laying itself out once
 * it has landed so its chips can be measured; it slides away when the last strike holding it ends.
 * A strip already wholly in view, and the web's (never marked `data-strike-strip`), stay as they are.
 */
const PEEK = "data-strip-peek";

type Hold = { count: number; sliding: boolean; stop: () => void };

/** The strips held up now, with how many strikes hold each and whether it is still sliding in. */
const holds = new WeakMap<HTMLElement, Hold>();

const none = () => undefined;

function wholeShown(el: HTMLElement) {
  const box = boxOf(el);
  const shown = shownBoxOf(el);
  return Boolean(box && shown && shown.height >= box.height - 1);
}

function slideIn(strip: HTMLElement, hold: Hold) {
  hold.stop();
  hold.sliding = true;
  strip.setAttribute(PEEK, "in");
  hold.stop = whenAnimationEnds(strip, () => {
    hold.sliding = false;
  });
}

function letGo(strip: HTMLElement, hold: Hold) {
  hold.stop();
  strip.removeAttribute(PEEK);
  // scrolled back up meanwhile: it is in its own place already, so there is nothing to slide
  if (wholeShown(strip)) {
    holds.delete(strip);
    return;
  }
  strip.setAttribute(PEEK, "out");
  hold.stop = whenAnimationEnds(strip, () => {
    strip.removeAttribute(PEEK);
    holds.delete(strip);
  });
}

/**
 * Brings the strip in for a strike when it is scrolled out of view, and calls `ready` once it has
 * slid into place (at once when nothing needs to move). Answers the strike's release.
 */
export function holdStrip(ready: () => void): () => void {
  const strip = document.querySelector<HTMLElement>("[data-strike-strip]");
  let hold = strip ? holds.get(strip) : undefined;
  if (!strip || (!hold && wholeShown(strip))) {
    ready();
    return none;
  }
  if (!hold) {
    hold = { count: 0, sliding: false, stop: none };
    holds.set(strip, hold);
  }
  // sliding away after the last strike: back in for this one
  if (hold.count === 0) slideIn(strip, hold);
  hold.count += 1;
  const held = hold;
  let waiting: () => void = none;
  if (held.sliding) waiting = whenAnimationEnds(strip, ready);
  else ready();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    waiting();
    waiting = none;
    held.count -= 1;
    if (held.count === 0) letGo(strip, held);
  };
}
