import { useEffect, useRef } from "react";

import type { View } from "../map-geometry";

/** How long after the last move the picture is drawn afresh at its new size. */
const SETTLE_MS = 180;

/**
 * Keeps the map's picture on its own compositor layer while it pans and zooms, so the browser moves
 * the drawing it already has rather than drawing the whole detailed city again every frame; once the
 * view has been still a moment the layer is let go, and the picture is drawn sharp at its new size.
 */
export function useMovingLayer(view: View | null) {
  const layer = useRef<HTMLDivElement | null>(null);
  const first = useRef(true);
  useEffect(() => {
    const element = layer.current;
    if (!element || !view) return;
    if (first.current) {
      first.current = false;
      return;
    }
    element.style.willChange = "transform";
    const settle = window.setTimeout(() => {
      element.style.willChange = "";
    }, SETTLE_MS);
    return () => window.clearTimeout(settle);
  }, [view]);
  return layer;
}
