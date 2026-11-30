/**
 * The campaign map's view as plain numbers (no DOM): where the picture sits in its frame and how
 * far it is zoomed. A point of the picture (`world`, in the picture's own pixels) shows on screen
 * at `world * scale + (x, y)`, the frame's top left being (0, 0).
 */

export type Size = { width: number; height: number };
export type Point = { x: number; y: number };
export type View = { x: number; y: number; scale: number };
export type Limits = { min: number; max: number };

/** The app's own art is drawn on a 1600 × 1000 sheet; an uploaded picture keeps its own size. */
export const ART_SIZE: Size = { width: 1600, height: 1000 };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** The whole picture in the frame, centred, with a little room around it. */
export function fitView(frame: Size, world: Size, room = 0.04): View {
  const scale = Math.min(frame.width / world.width, frame.height / world.height) * (1 - room);
  return {
    scale,
    x: (frame.width - world.width * scale) / 2,
    y: (frame.height - world.height * scale) / 2,
  };
}

/** How far it may zoom: out to half the fitted size, in to four times the picture's own pixels. */
export function zoomLimits(fit: number): Limits {
  return { min: fit * 0.5, max: Math.max(fit * 8, 1.5) };
}

/** The picture's point under a point of the frame. */
export function toWorld(view: View, screen: Point): Point {
  return { x: (screen.x - view.x) / view.scale, y: (screen.y - view.y) / view.scale };
}

/** Zoomed by `factor` about a point of the frame, which stays where it is (the wheel, a pinch). */
export function zoomAt(view: View, factor: number, at: Point, limits: Limits): View {
  const scale = clamp(view.scale * factor, limits.min, limits.max);
  const world = toWorld(view, at);
  return { scale, x: at.x - world.x * scale, y: at.y - world.y * scale };
}

/** Moved by a drag of (dx, dy) pixels. */
export function panBy(view: View, dx: number, dy: number): View {
  return { ...view, x: view.x + dx, y: view.y + dy };
}

/**
 * Kept within reach: at least `margin` pixels of the picture stay in the frame on each axis, so it
 * can never be dragged out of sight.
 */
export function keepInFrame(view: View, frame: Size, world: Size, margin = 80): View {
  const width = world.width * view.scale;
  const height = world.height * view.scale;
  return {
    ...view,
    x: clamp(view.x, margin - width, frame.width - margin),
    y: clamp(view.y, margin - height, frame.height - margin),
  };
}

/** The picture's point in the middle of `area` (the frame, or the part a panel leaves). */
export function centreOn(view: View, world: Point, area: Size & Point, scale = view.scale): View {
  return {
    scale,
    x: area.x + area.width / 2 - world.x * scale,
    y: area.y + area.height / 2 - world.y * scale,
  };
}

/** One pinch step: the view at the pinch's start, moved and zoomed as the two fingers moved. */
export function pinchView(
  start: View,
  from: { mid: Point; distance: number },
  to: { mid: Point; distance: number },
  limits: Limits
): View {
  const factor = from.distance > 0 ? to.distance / from.distance : 1;
  const zoomed = zoomAt(start, factor, from.mid, limits);
  return panBy(zoomed, to.mid.x - from.mid.x, to.mid.y - from.mid.y);
}

/** A district's place (percentages of the picture) in the picture's own pixels. */
export function percentToWorld(place: Point, world: Size): Point {
  return { x: (place.x / 100) * world.width, y: (place.y / 100) * world.height };
}

/** A point of the picture as a district's place: percentages within it, to one decimal. */
export function worldToPercent(point: Point, world: Size): Point {
  const round = (value: number) => Math.round(clamp(value, 0, 100) * 10) / 10;
  return { x: round((point.x / world.width) * 100), y: round((point.y / world.height) * 100) };
}

/** The zoom the markers are drawn at their own size: about a web page's whole map. */
const MARKER_ZOOM = 0.6;

/**
 * How large the markers and their names draw at this zoom: smaller zoomed far out (a phone's whole
 * map), a little larger zoomed in, never scaling as the picture does.
 */
export function markerScale(scale: number) {
  return clamp(Math.sqrt(scale / MARKER_ZOOM), 0.6, 1.4);
}

/**
 * Where the map opens: the whole picture, unless the frame is much taller than the picture is
 * (a phone held upright), where it fills the frame's height, centred, to be panned across.
 */
export function openingView(frame: Size, world: Size): View {
  const fit = fitView(frame, world);
  if (frame.width / frame.height > (world.width / world.height) * 0.75) return fit;
  const scale = (frame.height / world.height) * 0.98;
  return {
    scale,
    x: (frame.width - world.width * scale) / 2,
    y: (frame.height - world.height * scale) / 2,
  };
}

/** The distance and midpoint of two fingers. */
export function twoFingers(a: Point, b: Point) {
  return {
    mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    distance: Math.hypot(a.x - b.x, a.y - b.y),
  };
}
