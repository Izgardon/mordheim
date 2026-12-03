import { useLayoutEffect, useState } from "react";

/** A phone's sheet from the bottom, or the web's modal in the middle: one only matches its own kind. */
export type StackKind = "sheet" | "modal";

/**
 * The height of the open sheet or modal of the same kind just under this one, else null. Each
 * portals onto the page in the order it opened, so the one before it in the page is the one under
 * it.
 */
export function heightUnder(node: HTMLElement, kind: StackKind): number | null {
  const open = Array.from(document.querySelectorAll<HTMLElement>(`[data-stack="${kind}"]`));
  const index = open.indexOf(node);
  const below = index > 0 ? open[index - 1] : null;
  return below && below.offsetHeight > 0 ? below.offsetHeight : null;
}

/**
 * A sheet or modal opened over another of its kind is at least as tall as it (William, 3 Dec 2026:
 * "when a modal sits on top of another modal can we make sure the new one is minimum same height
 * as the one under it"), so the one under it never shows above it. Measured once, as it opens;
 * the returned ref goes on the element marked `data-stack`.
 */
export function useStackHeight(kind: StackKind) {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  useLayoutEffect(() => {
    setHeight(node ? heightUnder(node, kind) : null);
  }, [node, kind]);
  return [setNode, height] as const;
}
