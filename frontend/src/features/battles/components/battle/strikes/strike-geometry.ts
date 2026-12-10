/** Where a strike flies, from the boxes the screen holds now: pure, so the browser only measures. */
export type Point = { x: number; y: number };
export type Box = { left: number; top: number; width: number; height: number };
export type Viewport = { width: number; height: number };

/** How far past the screen's edge an attack from a card not on screen starts. */
export const EDGE_OUTSIDE = 48;
/** How far in from the screen's edge a strike at a target off the screen lands, and its size. */
export const EDGE_INSET = 40;
export const EDGE_HIT = 80;

export const centre = (box: Box): Point => ({
  x: box.left + box.width / 2,
  y: box.top + box.height / 2,
});

const area = (box: Box) => Math.max(0, box.width) * Math.max(0, box.height);

/** Some of it is on the screen. */
export const onScreen = (box: Box, view: Viewport) =>
  box.width > 0 &&
  box.height > 0 &&
  box.left < view.width &&
  box.top < view.height &&
  box.left + box.width > 0 &&
  box.top + box.height > 0;

/** The part of a box inside another (a card inside its scrolling column), or null for none. */
export function clip(box: Box, within: Box): Box | null {
  const left = Math.max(box.left, within.left);
  const top = Math.max(box.top, within.top);
  const right = Math.min(box.left + box.width, within.left + within.width);
  const bottom = Math.min(box.top + box.height, within.top + within.height);
  return right > left && bottom > top
    ? { left, top, width: right - left, height: bottom - top }
    : null;
}

/** All of it shows: nothing of it is cut off by its column or the screen. */
export const wholeShown = (box: Box, seen: Box | null) =>
  seen !== null && area(seen) >= area(box) * 0.98;

/** An attack from no card on screen comes in from the side nearest its target, at its height. */
export const edgeStart = (target: Point, view: Viewport): Point => ({
  x: target.x < view.width / 2 ? -EDGE_OUTSIDE : view.width + EDGE_OUTSIDE,
  y: target.y,
});

/** A target off the screen: a strike lands just inside the screen's edge, on the way to it. */
export function edgeBox(target: Box, view: Viewport): Box {
  const point = centre(target);
  const x = Math.min(view.width - EDGE_INSET, Math.max(EDGE_INSET, point.x));
  const y = Math.min(view.height - EDGE_INSET, Math.max(EDGE_INSET, point.y));
  return { left: x - EDGE_HIT / 2, top: y - EDGE_HIT / 2, width: EDGE_HIT, height: EDGE_HIT };
}

/** The flight from one point to another: how far each way, and its heading in degrees. */
export function flight(from: Point, to: Point) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return { dx, dy, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
}

/** Where a line from the box's centre towards a point leaves the box: where an attack sets off. */
export function edgePoint(box: Box, toward: Point): Point {
  const middle = centre(box);
  const dx = toward.x - middle.x;
  const dy = toward.y - middle.y;
  if (dx === 0 && dy === 0) return middle;
  const reach = Math.min(
    dx === 0 ? Infinity : box.width / 2 / Math.abs(dx),
    dy === 0 ? Infinity : box.height / 2 / Math.abs(dy)
  );
  const along = Math.min(1, reach);
  return { x: middle.x + dx * along, y: middle.y + dy * along };
}

/**
 * Where a strike starts and lands: from the edge of the killer's card (else his side's chip)
 * facing the target, else from off the screen's nearest edge; into the target's middle.
 */
export function strikePath({
  from,
  to,
  view,
  travels,
}: {
  from: Box | null;
  to: Box | null;
  view: Viewport;
  travels: boolean;
}): { from: Point; to: Point } | null {
  if (!travels || !to) return null;
  const end = centre(to);
  return { from: from ? edgePoint(from, end) : edgeStart(end, view), to: end };
}

/**
 * An arrow's slight arc: how far its middle lifts off the straight line (in the flight's own
 * frame, so up on the screen for a shot across it) and how far it tips at either end, in degrees.
 */
export function arcOf(from: Point, to: Point) {
  const { dx, dy, angle } = flight(from, to);
  const length = Math.hypot(dx, dy);
  const lift = (Math.cos((angle * Math.PI) / 180) >= 0 ? -1 : 1) * Math.min(56, length * 0.14);
  const tilt = length ? (Math.atan2(4 * lift, length) * 180) / Math.PI : 0;
  return { lift: Math.round(lift), tilt: Math.round(tilt * 10) / 10 };
}

/** Points part of the way along a flight, at each fraction: where a bolt sheds its motes. */
export const pointsAlong = (from: Point, to: Point, fractions: number[]) =>
  fractions.map((at) => ({
    at,
    x: from.x + (to.x - from.x) * at,
    y: from.y + (to.y - from.y) * at,
  }));

/** The first box of the candidates that is on the screen. */
export const firstOnScreen = (boxes: (Box | null | undefined)[], view: Viewport) =>
  boxes.find((box): box is Box => Boolean(box && onScreen(box, view))) ?? null;

/** Another player's strike brings his victim into view first, unless the reader is busy. */
export function scrollFirst({
  own,
  victim,
  seen,
  busy,
}: {
  own: boolean;
  /** The victim's card, all of it, and the part of it shown. */
  victim: Box | null;
  seen: Box | null;
  busy: boolean;
}) {
  return !own && !busy && victim !== null && !wholeShown(victim, seen);
}
