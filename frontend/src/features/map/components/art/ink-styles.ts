import type { SVGProps } from "react";

import type { Ink } from "../../art/pen";
import { INK, PEN } from "./palette";

type Style = SVGProps<SVGPathElement>;

const line = (stroke: string, strokeWidth: number, extra: Style = {}): Style => ({
  fill: "none",
  stroke,
  strokeWidth,
  ...extra,
});
const filled = (fill: string, strokeWidth = 0.55, extra: Style = {}): Style => ({
  fill,
  stroke: strokeWidth ? PEN : "none",
  strokeWidth,
  ...extra,
});
const pattern = (id: string, strokeWidth = 0): Style[] => [filled(`url(#map-${id})`, strokeWidth)];

/**
 * How each ink is laid: its fill or stroke, some filled with a pattern holding their tone and its
 * texture together (ArtDefs: the hatching in the shade, cobbles on the paving, furrows in the fields).
 */
export const INK_STYLES: Record<Ink, Style[]> = {
  field0: pattern("field-0"),
  field1: pattern("field-1"),
  field2: pattern("field-2"),
  field3: pattern("field-3"),
  hedge: [line("#5f5a32", 1.5, { strokeDasharray: "1.1 1.6", strokeOpacity: 0.85 })],
  marsh: [line(INK, 0.6, { strokeOpacity: 0.75 })],
  hillFace: [{ fill: "#e2cf9f", stroke: "none" }],
  hillLine: [line(INK, 1)],
  hachure: [line(INK, 0.7, { strokeOpacity: 0.75 })],
  track: [line("#e8d9b2", 6)],
  trackEdge: [line(INK, 0.6, { strokeDasharray: "5 3", strokeOpacity: 0.7 })],
  road: [line("url(#map-road)", 12)],
  lane: [line("#ede0bf", 7)],
  alley: [line("#e9dbb7", 4)],
  paving: pattern("paving", 0.6),
  garden: pattern("garden", 0.5),
  plot: [filled("url(#map-field-1)", 0.5, { strokeOpacity: 0.7 })],
  sand: pattern("sand", 0.8),
  pool: [filled("#9fb2a0", 0.6)],
  flow: [line("#5f7b69", 0.75, { strokeOpacity: 0.85 })],
  rock: [filled("#c2ab84", 1)],
  cliff: [line(INK, 0.6)],
  wood: [filled("#a88458", 0.55)],
  crater1: [filled("#a8916c", 0.8)],
  crater2: [filled("#8b7354", 0.7)],
  crater3: [filled("#6a553c", 0.7)],
  crater4: [filled("#3e3022", 0.7)],
  shadow: pattern("shade"),
  floor: [{ fill: "#cdb68d", stroke: "none" }],
  charFloor: [{ fill: "#5c4834", stroke: "none" }],
  wallBody: [filled("#d8c6a0", 1.1)],
  roofLit: [filled("#e2cfa6", 0.6)],
  roofMid: [filled("#c9b086", 0.6)],
  roofShade: pattern("roof-shade", 0.6),
  burntLit: [filled("#8a7d68", 0.6)],
  burntMid: [filled("#6c604f", 0.6)],
  burntShade: [filled("#4c4339", 0.6)],
  slateLit: [filled("#d2cbb6", 0.65)],
  slateMid: [filled("#aca58e", 0.65)],
  slateShade: pattern("slate-shade", 0.6),
  ruinWall: [line(PEN, 1.25, { strokeLinecap: "square" })],
  line: [line(INK, 0.45)],
  lineBold: [line(INK, 1.1)],
  ink: [{ fill: INK, stroke: "none" }],
  speck: [{ fill: INK, fillOpacity: 0.75, stroke: "none" }],
  tree: [filled("#a3a56d", 0.6)],
  treeShade: pattern("tree-shade"),
  yew: [filled("#4f5a3a", 0.6)],
  glint: [{ fill: "#93c46c", fillOpacity: 0.85, stroke: "#2f4a20", strokeWidth: 0.4 }],
};
