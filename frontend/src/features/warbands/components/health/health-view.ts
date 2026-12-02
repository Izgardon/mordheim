import { useState } from "react";

const keyOf = (warbandId: number) => `warband-health:${warbandId}`;

/** Whether the viewer folded the health check away on this warband, remembered in this browser. */
export function readHealthCollapsed(warbandId: number) {
  try {
    return window.localStorage.getItem(keyOf(warbandId)) === "closed";
  } catch {
    return false;
  }
}

function writeHealthCollapsed(warbandId: number, collapsed: boolean) {
  try {
    if (collapsed) window.localStorage.setItem(keyOf(warbandId), "closed");
    else window.localStorage.removeItem(keyOf(warbandId));
  } catch {
    // private window or blocked storage: the choice lasts this visit only
  }
}

/** The card's folded state for one warband, kept as the viewer changes it. */
export function useHealthCollapsed(warbandId: number) {
  const [collapsed, setCollapsed] = useState(() => readHealthCollapsed(warbandId));
  const toggle = () => {
    writeHealthCollapsed(warbandId, !collapsed);
    setCollapsed(!collapsed);
  };
  return { collapsed, toggle };
}
