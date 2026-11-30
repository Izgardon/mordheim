import { Maximize, Minus, Plus } from "lucide-react";

import { IconButton } from "@/components/ui/icon-button";

import type { PanZoom } from "../hooks/usePanZoom";

/** Zoom in, out and back to the whole map, for those not using a wheel or two fingers. */
export default function MapZoomControls({ panZoom }: { panZoom: PanZoom }) {
  return (
    <div
      className="absolute bottom-3 left-3 z-20 flex flex-col border border-border bg-panel shadow-[0_6px_16px_var(--color-shadow)]"
      data-map-overlay
    >
      <IconButton look="plain" aria-label="Zoom in" onClick={() => panZoom.zoomBy(1.4)}>
        <Plus aria-hidden="true" />
      </IconButton>
      <IconButton look="plain" aria-label="Zoom out" onClick={() => panZoom.zoomBy(1 / 1.4)}>
        <Minus aria-hidden="true" />
      </IconButton>
      <IconButton look="plain" aria-label="Show the whole map" onClick={panZoom.fitAll}>
        <Maximize aria-hidden="true" />
      </IconButton>
    </div>
  );
}
