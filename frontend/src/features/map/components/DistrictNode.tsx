import { useRef, type PointerEvent } from "react";

import { cn } from "@/lib/utils";

import type { Point } from "../map-geometry";
import type { MapDistrict } from "../types";
import BrushMarker from "./BrushMarker";

/**
 * What the ring is filled with: nothing while nobody holds it (William, 3 Dec 2026: "Make empty
 * unless claimed"), else the holder's colour, the district's own, or the map's.
 */
export function markerColour(district: MapDistrict) {
  if (!district.holder) return null;
  return district.holder.colour || district.colour || "#2a1d12";
}

/**
 * One district on the map: a painted ring (washed with its holder's colour) and its name on a banner,
 * drawn at its place in the frame and at a steady size whatever the zoom. A tap opens it; in the
 * editor's Move tool it is dragged to a new place instead (`onDrag` while moving, `onDrop` once).
 */
export default function DistrictNode({
  district,
  at,
  size,
  selected,
  marked,
  draggable,
  onSelect,
  onDrag,
  onDrop,
}: {
  district: MapDistrict;
  /** Its place in the frame's pixels. */
  at: Point;
  /** The marker's scale at this zoom (`markerScale`). */
  size: number;
  selected: boolean;
  /** The first district picked in the editor's Connect tool. */
  marked: boolean;
  draggable: boolean;
  onSelect: () => void;
  onDrag: (event: PointerEvent<HTMLButtonElement>) => void;
  onDrop: (event: PointerEvent<HTMLButtonElement>) => void;
}) {
  const dragged = useRef(false);
  const pressing = useRef(false);
  const holder = district.holder;
  const label = holder ? `${district.name}, held by ${holder.name}` : district.name;

  const drag = draggable
    ? {
        onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
          event.stopPropagation();
          event.currentTarget.setPointerCapture?.(event.pointerId);
          pressing.current = true;
          dragged.current = false;
        },
        onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
          if (!pressing.current) return;
          dragged.current = true;
          onDrag(event);
        },
        onPointerUp: (event: PointerEvent<HTMLButtonElement>) => {
          pressing.current = false;
          if (dragged.current) onDrop(event);
        },
      }
    : {};

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={selected}
      data-district={district.id}
      onClick={() => {
        if (dragged.current) {
          dragged.current = false;
          return;
        }
        onSelect();
      }}
      {...drag}
      style={{ left: at.x, top: at.y, transform: `translate(-50%, -15px) scale(${size})` }}
      className={cn(
        "group absolute flex origin-[50%_15px] flex-col items-center gap-1 outline-none",
        draggable ? "cursor-grab touch-none active:cursor-grabbing" : "cursor-pointer",
        selected || marked ? "z-20" : "z-10"
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "relative block h-[30px] w-[30px] rounded-full transition-transform group-hover:scale-110 group-focus-visible:ring-4 group-focus-visible:ring-accent",
          selected && "scale-125 group-hover:scale-125"
        )}
      >
        <BrushMarker
          seed={district.id}
          colour={markerColour(district)}
          selected={selected}
          marked={marked}
        />
      </span>
      <span
        className={cn(
          "whitespace-nowrap border border-[#8c6a3e] bg-[#22170e]/90 px-1.5 py-px font-display text-[12px] font-semibold leading-tight text-[#f3e6c8] shadow-[0_1px_3px_rgba(0,0,0,0.5)]",
          selected && "border-accent bg-[#22170e]"
        )}
      >
        {district.name}
      </span>
    </button>
  );
}
