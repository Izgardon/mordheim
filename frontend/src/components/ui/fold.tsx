import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { whenAnimationEnds } from "@/lib/motion/play-once";

import { FOLD_SNAP, scrollOpenedToTop } from "./scroll-opened";

type Phase = "shut" | "opening" | "open" | "closing";

/** What a fold does next as `open` changes: it opens and shuts through a move, or snaps shut. */
export function nextPhase(phase: Phase, open: boolean, snapShut: boolean): Phase {
  if (open) return phase === "shut" || phase === "closing" ? "opening" : phase;
  if (phase === "open" || phase === "opening") return snapShut ? "shut" : "closing";
  return phase;
}

/**
 * The open part of a collapsible (a unit card's body, an open row's content), opened as an iron
 * plate drops (styles/motion.css: its height grows from nothing and stops hard, its content landing a
 * pixel past its place and settling in the same moment) and shut the same way back, its content kept until it is gone. Settled,
 * the fold and its clip are no boxes at all (`display: contents`), so the content lays out as if
 * it stood in the container itself; one already open when it first renders doesn't move (pages
 * never animate in). With no animation to wait on (reduced motion, tests) it changes at once.
 * `snapShut` closes it at once (a card whose layout changes as it closes).
 */
export function Fold({
  open,
  snapShut = false,
  children,
}: {
  open: boolean;
  snapShut?: boolean;
  children?: ReactNode;
}) {
  const [phase, setPhase] = useState<Phase>(open ? "open" : "shut");
  const next = nextPhase(phase, open, snapShut);
  if (next !== phase) setPhase(next);
  // the content it shut on, shown while it shuts (an open row's parent drops it at once)
  const kept = useRef(children);
  if (open) kept.current = children;
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || (phase !== "opening" && phase !== "closing")) return;
    // a phone brings the row or card it opens to the top (never on first render: pages don't move)
    if (phase === "opening") scrollOpenedToTop(el.parentElement);
    const settle = () => {
      if (phase === "opening") setPhase((now) => (now === "opening" ? "open" : now));
      else setPhase((now) => (now === "closing" ? "shut" : now));
    };
    const stop = whenAnimationEnds(el, settle);
    // shutting, it goes at once when a phone opens a row below it (scroll-opened.ts)
    if (phase === "closing") el.addEventListener(FOLD_SNAP, settle);
    return () => {
      stop();
      el.removeEventListener(FOLD_SNAP, settle);
    };
  }, [phase]);

  if (next === "shut") return null;
  return (
    <div ref={ref} data-fold={next} className="motion-fold">
      <div className="motion-fold-clip">{next === "closing" ? kept.current : children}</div>
    </div>
  );
}
