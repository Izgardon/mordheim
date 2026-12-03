import { memo } from "react";

import { ISLAND, riverPath, wallPoint } from "../../art/geography";
import type { Ink } from "../../art/pen";
import { POOL } from "../../art/river";
import { sheetEdge } from "../../art/sheet";
import { mottling } from "../../art/sheet-marks";
import { useCityDrawing } from "../../hooks/useCityDrawing";
import { ART_SIZE } from "../../map-geometry";
import ArtDefs from "./ArtDefs";
import Cartography from "./Cartography";
import InkPaths from "./InkPaths";
import { INK, WATER } from "./palette";
import SheetAge from "./SheetAge";

const SHEET = sheetEdge();
const MOTTLING = mottling();
const RIVER = riverPath();
const CITY_GROUND = `M${Array.from({ length: 120 }, (_, i) => {
  const p = wallPoint((i / 120) * Math.PI * 2);
  return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
}).join("L")}Z`;

const COUNTRY: Ink[] = [
  "field0",
  "field1",
  "field2",
  "field3",
  "hedge",
  "marsh",
  "hillFace",
  "hillLine",
  "hachure",
  "track",
  "trackEdge",
];
const STREETS: Ink[] = ["road", "lane", "alley"];
const STANDING: Ink[] = [
  "paving",
  "garden",
  "plot",
  "sand",
  "pool",
  "flow",
  "crater1",
  "crater2",
  "crater3",
  "crater4",
  "shadow",
  "rock",
  "cliff",
  "wood",
  "floor",
  "charFloor",
  "wallBody",
  "roofLit",
  "roofMid",
  "roofShade",
  "burntLit",
  "burntMid",
  "burntShade",
  "slateLit",
  "slateMid",
  "slateShade",
  "ruinWall",
  "line",
  "lineBold",
  "ink",
  "speck",
  "tree",
  "treeShade",
  "yew",
  "glint",
];

/** The river Stir's water: its inked banks, then the water, darker at the sides, the pool round The Rock. */
function Water() {
  const pool = (grow: number, fill: string) => (
    <ellipse cx={ISLAND.x} cy={ISLAND.y} rx={POOL.rx + grow} ry={POOL.ry + grow} fill={fill} />
  );
  return (
    <g fill="none" strokeLinecap="round">
      <path d={RIVER} stroke={INK} strokeWidth={58} />
      {pool(3, INK)}
      <path d={RIVER} stroke="#93a593" strokeWidth={53} />
      {pool(0.5, "#93a593")}
      <path d={RIVER} stroke={WATER} strokeWidth={40} />
      {pool(-6, WATER)}
      <path d={RIVER} stroke="#b7c4b1" strokeWidth={18} strokeOpacity={0.6} />
    </g>
  );
}

/**
 * The app's own drawing of the city of Mordheim (William, 30 Nov 2026: original art, never a copy;
 * 3 Dec 2026: "its not high detail enough"): a torn, burned and tea-stained parchment sheet, the
 * walled city split by the river Stir with Middle Bridge and The Rock, its streets and houses, the
 * crater of the Pit, its landmarks at their districts, the fields and hamlets outside, a title, a
 * compass and a scale. Drawn once on the 1600 × 1000 sheet; `plain` is the sheet alone.
 */
function MapArt({ plain = false }: { plain?: boolean }) {
  const drawing = useCityDrawing(!plain);
  return (
    <svg
      viewBox={`0 0 ${ART_SIZE.width} ${ART_SIZE.height}`}
      width={ART_SIZE.width}
      height={ART_SIZE.height}
      aria-hidden="true"
      className="pointer-events-none block select-none font-display"
    >
      <ArtDefs edge={SHEET.edge} />
      <path d={SHEET.fringe} fill="#dcc59a" />
      <path d={SHEET.edge} fill="url(#map-paper)" />
      <g clipPath="url(#map-sheet)">
        <path d={MOTTLING.dark} fill="#7a5a2e" fillOpacity={0.05} />
        <path d={MOTTLING.light} fill="#fff3d6" fillOpacity={0.07} />
        {drawing === null ? null : (
          <g strokeLinecap="round" strokeLinejoin="round">
            <InkPaths inks={drawing.inks} names={COUNTRY} />
            <path d={CITY_GROUND} fill="#dfcda5" />
            <path d={CITY_GROUND} fill="url(#map-stipple)" />
            <circle cx={1008} cy={664} r={210} fill="url(#map-scorch)" />
            <InkPaths inks={drawing.inks} names={STREETS} />
            <Water />
            <InkPaths inks={drawing.inks} names={STANDING} />
            <Cartography />
          </g>
        )}
      </g>
      <SheetAge sheet={SHEET} />
    </svg>
  );
}

export default memo(MapArt);
