/**
 * The app's drawing of Mordheim, made once on first use: the countryside, the streets, the houses,
 * the river, the Pit, the walls, the landmarks and the hamlets, all laid into the pen's inks.
 */
import { drawHouses } from "./buildings";
import { drawCountryside, TRACKS } from "./countryside";
import { HAMLETS } from "./geography";
import { drawGrounds } from "./grounds";
import { drawHalls } from "./halls";
import { drawHamlets } from "./hamlets";
import { layHouses } from "./houses";
import { Pen, type Ink } from "./pen";
import { drawPit } from "./pit";
import { seeded } from "./random";
import { drawRiver } from "./river";
import { layStreets, smooth, type StreetKind } from "./streets";
import { drawWalls } from "./walls";

export type CityDrawing = { inks: Partial<Record<Ink, string>> };

const STREET_INK: Record<StreetKind, Ink> = { road: "road", lane: "lane", alley: "alley" };

function draw(): CityDrawing {
  const pen = new Pen();
  drawCountryside(pen, HAMLETS);
  const map = layStreets();
  for (const street of map.streets) pen.line(STREET_INK[street.kind], street.points);
  const { houses, yards, plots } = layHouses(map);
  for (const plot of plots) pen.shape("plot", plot);
  drawHouses(pen, houses, yards);
  drawRiver(pen, map.bridge);
  drawPit(pen);
  drawWalls(pen);
  const random = seeded(4711);
  drawHalls(pen, random);
  drawGrounds(pen, random);
  drawHamlets(
    pen,
    TRACKS.map((track) => smooth(track, 5))
  );
  return { inks: pen.paths() };
}

let drawn: CityDrawing | null = null;

/** The drawing, made the first time it is asked for. */
export function cityDrawing() {
  drawn ??= draw();
  return drawn;
}
