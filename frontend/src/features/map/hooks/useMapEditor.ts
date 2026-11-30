import { useState } from "react";
import { toast } from "sonner";

import { getErrorMessage } from "@/lib/get-error-message";

import type { useMapWrites } from "../api/map-queries";
import { roadBetween } from "../map-graph";
import type { Point } from "../map-geometry";
import type { CampaignMapPage, MapDistrict } from "../types";

export type MapTool = "move" | "connect";

/**
 * The editor's state (`manage_map`): on or off, its tool (Move drags markers and opens a
 * district's form; Connect joins or parts the next two districts tapped), and the first district
 * of a road being made.
 */
export function useMapEditor(
  page: CampaignMapPage | undefined,
  writes: ReturnType<typeof useMapWrites>
) {
  const [editing, setEditing] = useState(false);
  const [tool, setTool] = useState<MapTool>("move");
  const [marked, setMarked] = useState<number | null>(null);

  const failed = (what: string) => (error: unknown) =>
    toast.error(what, { description: getErrorMessage(error) });

  /** A tap in the Connect tool: the first marks a district, the second joins or parts the two. */
  const link = (district: MapDistrict) => {
    if (marked === null || marked === district.id) {
      setMarked(marked === district.id ? null : district.id);
      return;
    }
    const road = page ? roadBetween(page.connections, marked, district.id) : undefined;
    if (road) writes.disconnect.mutate(road.id, { onError: failed("Couldn't take the road off.") });
    else
      writes.connect.mutate(
        { a: marked, b: district.id },
        { onError: failed("Couldn't join them.") }
      );
    setMarked(null);
  };

  const move = (district: MapDistrict, place: Point) =>
    writes.move.mutate(
      { id: district.id, ...place },
      { onError: failed("Couldn't move the district.") }
    );

  return {
    editing,
    tool,
    marked,
    setTool: (next: MapTool) => {
      setTool(next);
      setMarked(null);
    },
    toggle: () => {
      setEditing((on) => !on);
      setMarked(null);
    },
    link,
    move,
    failed,
  };
}

export type MapEditor = ReturnType<typeof useMapEditor>;
