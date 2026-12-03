import { useState, type PointerEvent, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import { neighboursOf, roadEnds } from "../map-graph";
import {
  markerScale,
  percentToWorld,
  toWorld,
  worldToPercent,
  type Point,
  type Size,
} from "../map-geometry";
import { useMovingLayer } from "../hooks/useMovingLayer";
import type { PanZoom } from "../hooks/usePanZoom";
import type { CampaignMapPage, MapDistrict } from "../types";
import ConnectionLines from "./ConnectionLines";
import DistrictNode from "./DistrictNode";
import MapBackdrop from "./MapBackdrop";

type Drag = { id: number; place: Point } | null;

/** A district's painted ring, to its outer edge, at a marker scale of 1 (BrushMarker's). */
const RING_RADIUS = 15;

/**
 * The map's frame: the picture panned and zoomed, the roads as red lines and the districts'
 * markers over it at a steady size. A tap on a marker opens it; the editor's Move tool drags it
 * (its new place is sent once, on release). `children` sit over the frame (the zoom buttons).
 */
export default function MapCanvas({
  campaignId,
  page,
  world,
  panZoom,
  selectedId,
  markedId,
  dragging,
  onSelect,
  onMove,
  className,
  children,
}: {
  campaignId: number;
  page: CampaignMapPage;
  world: Size;
  panZoom: PanZoom;
  selectedId: number | null;
  markedId: number | null;
  /** The editor's Move tool: markers drag rather than pan the map. */
  dragging: boolean;
  onSelect: (district: MapDistrict) => void;
  onMove: (district: MapDistrict, place: Point) => void;
  className?: string;
  children?: ReactNode;
}) {
  const [drag, setDrag] = useState<Drag>(null);
  const { view, frame } = panZoom;
  const layer = useMovingLayer(view);
  const placeOf = (district: MapDistrict) =>
    drag?.id === district.id ? drag.place : { x: district.x, y: district.y };
  const screen = (place: Point) => {
    const point = percentToWorld(place, world);
    return view
      ? { x: point.x * view.scale + view.x, y: point.y * view.scale + view.y }
      : { x: -999, y: -999 };
  };
  const placeUnder = (event: PointerEvent) =>
    view ? worldToPercent(toWorld(view, panZoom.local(event)), world) : null;
  const lit = new Set(
    selectedId ? neighboursOf(page, selectedId).map((district) => district.id) : []
  );
  const roads = roadEnds(page).map(({ road, a, b }) => ({
    road,
    from: screen(placeOf(a)),
    to: screen(placeOf(b)),
    lit: selectedId !== null && (a.id === selectedId || b.id === selectedId),
  }));
  const size = view ? markerScale(view.scale) : 1;

  return (
    <div
      ref={panZoom.frameRef}
      {...panZoom.handlers}
      data-testid="map-frame"
      data-pans-itself=""
      className={cn(
        "relative touch-none select-none overflow-hidden border border-border bg-[#2a2219]",
        className
      )}
    >
      {view ? (
        <div
          ref={layer}
          className="absolute left-0 top-0 origin-top-left"
          style={{
            width: world.width,
            height: world.height,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          }}
        >
          <MapBackdrop
            campaignId={campaignId}
            picture={page.map}
            width={world.width}
            height={world.height}
          />
        </div>
      ) : null}
      {view && frame ? (
        <>
          <ConnectionLines
            roads={roads}
            width={frame.width}
            height={frame.height}
            dimmed={selectedId !== null}
            gap={RING_RADIUS * size}
          />
          {page.districts.map((district) => (
            <DistrictNode
              key={district.id}
              district={district}
              at={screen(placeOf(district))}
              size={size * (lit.has(district.id) ? 1.05 : 1)}
              selected={district.id === selectedId}
              marked={district.id === markedId}
              draggable={dragging}
              onSelect={() => onSelect(district)}
              onDrag={(event) => {
                const place = placeUnder(event);
                if (place) setDrag({ id: district.id, place });
              }}
              onDrop={(event) => {
                const place = placeUnder(event);
                setDrag(null);
                if (place) onMove(district, place);
              }}
            />
          ))}
        </>
      ) : null}
      {children}
    </div>
  );
}
