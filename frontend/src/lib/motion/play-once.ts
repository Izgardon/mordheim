import { animates, animationTotalMs, END_SLACK_MS } from "./timing";

/**
 * Calls `done` once the element's current animation ends, or at once when it has none (reduced
 * motion, jsdom), with whether it animated. Answers a function that stops listening.
 */
export function whenAnimationEnds(el: Element, done: (animated: boolean) => void): () => void {
  const style = window.getComputedStyle(el);
  if (!animates(style)) {
    done(false);
    return () => undefined;
  }
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    stop();
    done(true);
  };
  const onEnd = (event: Event) => {
    if (event.target === el) finish();
  };
  const timer = window.setTimeout(finish, animationTotalMs(style) + END_SLACK_MS);
  el.addEventListener("animationend", onEnd);
  el.addEventListener("animationcancel", onEnd);
  function stop() {
    window.clearTimeout(timer);
    el.removeEventListener("animationend", onEnd);
    el.removeEventListener("animationcancel", onEnd);
  }
  return () => {
    finished = true;
    stop();
  };
}

/**
 * Plays a one-shot animation keyed on an attribute (`data-plate-thud`, `data-plate-travel`) on an
 * element React doesn't style that way: set it (again, from the start), then take it off when the
 * animation ends.
 */
export function playOnce(el: Element | null | undefined, attribute: string) {
  if (!el) return;
  const playing = plays.get(el);
  playing?.get(attribute)?.();
  el.removeAttribute(attribute);
  // a reflow between taking it off and putting it back starts the animation afresh
  void (el as HTMLElement).offsetWidth;
  el.setAttribute(attribute, "");
  const stop = whenAnimationEnds(el, () => {
    el.removeAttribute(attribute);
    plays.get(el)?.delete(attribute);
  });
  if (el.hasAttribute(attribute)) {
    plays.set(el, (playing ?? new Map()).set(attribute, stop));
  }
}

/** The one-shot animations playing, so a replay stops the last one's listener first. */
const plays = new WeakMap<Element, Map<string, () => void>>();
