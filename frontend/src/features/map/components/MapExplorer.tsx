import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Bone } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { useCampaignMap, useMapWrites } from "../api/map-queries";
import { neighboursOf } from "../map-graph";
import { ART_SIZE, percentToWorld, toWorld, worldToPercent } from "../map-geometry";
import { useMapEditor } from "../hooks/useMapEditor";
import { usePanZoom } from "../hooks/usePanZoom";
import type { CampaignMapPage, MapDistrict } from "../types";
import DistrictDetail from "./DistrictDetail";
import DistrictForm from "./DistrictForm";
import DistrictPanel from "./DistrictPanel";
import DistrictSearch from "./DistrictSearch";
import MapCanvas from "./MapCanvas";
import MapEditBar from "./MapEditBar";
import MapRules from "./MapRules";
import MapZoomControls from "./MapZoomControls";

/** The web's panel covers the map's right side: a district is brought to the middle of the rest. */
const PANEL_ROOM = 424;

/** The picture's size: the uploaded image's own, else the art's sheet. */
export function worldOf(page: CampaignMapPage | undefined) {
  const image = page?.map.background === "image" ? page.map.image : null;
  return image ? { width: image.width, height: image.height } : ART_SIZE;
}

/**
 * The campaign map (William, 30 Nov 2026): the map's own rules as pills, the picture to pan and
 * zoom, its districts and roads, Find a district, and an open district's panel (its holder, rules
 * and connected districts). Those with `manage_map` switch Edit map on to move, add, edit, join
 * and part districts and change the picture; those with `manage_campaign_rules` write its rules.
 */
export default function MapExplorer({
  campaignId,
  canManage,
  canManageRules,
  isMobile,
}: {
  campaignId: number;
  canManage: boolean;
  canManageRules: boolean;
  isMobile: boolean;
}) {
  const query = useCampaignMap(campaignId);
  const page = query.data;
  const world = worldOf(page);
  const panZoom = usePanZoom(world.width, world.height);
  const writes = useMapWrites(campaignId);
  const editor = useMapEditor(page, writes);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = page?.districts.find((district) => district.id === selectedId) ?? null;
  const editing = canManage && editor.editing;
  const marked = page?.districts.find((district) => district.id === editor.marked) ?? null;

  // the part of the frame the web's panel leaves (a phone's sheet comes and goes over it all)
  const { frame, view } = panZoom;
  const room =
    !isMobile && frame && frame.width - PANEL_ROOM > 200
      ? { x: 0, y: 0, width: frame.width - PANEL_ROOM, height: frame.height }
      : undefined;
  /** From a link or a search it comes to the middle, zoomed in; tapped, out from under the panel. */
  const open = (district: MapDistrict, focus = false) => {
    setSelectedId(district.id);
    const point = percentToWorld(district, world);
    if (focus) panZoom.focus(point, room);
    else if (room && view && point.x * view.scale + view.x > room.width - 40) {
      panZoom.focus(point, room, false);
    }
  };
  const tap = (district: MapDistrict) =>
    editing && editor.tool === "connect" ? editor.link(district) : open(district);
  const add = () => {
    const middle =
      view && frame ? toWorld(view, { x: frame.width / 2, y: frame.height / 2 }) : null;
    const place = middle ? worldToPercent(middle, world) : { x: 50, y: 50 };
    writes.save.mutate(
      { name: "New district", ...place, rules: [] },
      {
        onSuccess: (made) => setSelectedId(made.id),
        onError: editor.failed("Couldn't add a district."),
      }
    );
  };

  const panel = page ? (
    <DistrictPanel
      title={selected?.name ?? null}
      kicker={editing ? "Edit district" : "District"}
      isMobile={isMobile}
      onClose={() => setSelectedId(null)}
    >
      {selected && editing ? (
        <DistrictForm
          key={selected.id}
          district={selected}
          writes={writes}
          onRemoved={() => setSelectedId(null)}
        />
      ) : selected ? (
        <DistrictDetail
          campaignId={campaignId}
          district={selected}
          neighbours={neighboursOf(page, selected.id)}
          takers={page.takers}
          onOpen={(district) => open(district, true)}
        />
      ) : null}
    </DistrictPanel>
  ) : null;

  if (query.isError && !page) {
    return <ErrorState message="Couldn't load the map." onRetry={() => void query.refetch()} />;
  }
  // the frame leaves room for the city's skyline at the page's head, and for the line of pills the
  // map's rules take above it
  const pills = Boolean(page?.rules.length) || (canManageRules && editing);
  const frameHeight = isMobile
    ? cn(pills ? "h-[calc(100dvh-348px)]" : "h-[calc(100dvh-302px)]", "min-h-[360px]")
    : cn(pills ? "h-[calc(100dvh-378px)]" : "h-[calc(100dvh-332px)]", "min-h-[480px]");

  return (
    <div className="flex flex-col gap-3">
      {page ? (
        <MapRules
          campaignId={campaignId}
          rules={page.rules}
          canManage={canManageRules}
          editing={editing}
        />
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {page ? (
          <DistrictSearch
            districts={page.districts}
            onPick={(district) => open(district, true)}
            className={isMobile ? "min-w-0 flex-1" : "w-[300px]"}
          />
        ) : null}
        {canManage ? (
          <Button
            variant={editing ? "primary" : "secondary"}
            aria-pressed={editing}
            onClick={editor.toggle}
          >
            {editing ? "Done" : "Edit map"}
          </Button>
        ) : null}
        {editing && page ? (
          <MapEditBar
            editor={editor}
            writes={writes}
            picture={page.map}
            onAdd={add}
            resetsRules={canManageRules}
          />
        ) : null}
      </div>
      {page ? (
        <MapCanvas
          campaignId={campaignId}
          page={page}
          world={world}
          panZoom={panZoom}
          selectedId={selectedId}
          markedId={editor.marked}
          dragging={editing && editor.tool === "move"}
          onSelect={tap}
          onMove={editor.move}
          className={cn(frameHeight)}
        >
          <MapZoomControls panZoom={panZoom} />
          {editing && editor.tool === "connect" && marked ? (
            <p
              role="status"
              data-map-overlay
              className="absolute left-1/2 top-3 z-30 m-0 -translate-x-1/2 border border-accent-line bg-panel px-3 py-2 text-sm text-ink shadow-[0_6px_16px_var(--color-shadow)]"
            >
              {`${marked.name}: tap another district to join or part them.`}
            </p>
          ) : null}
          {isMobile ? null : panel}
        </MapCanvas>
      ) : (
        <Bone className={cn("w-full", frameHeight)} />
      )}
      {isMobile ? panel : null}
    </div>
  );
}
