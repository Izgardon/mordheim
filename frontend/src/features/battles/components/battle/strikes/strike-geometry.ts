/** Where a strike flies, from the boxes the screen holds now: pure, so the browser only measures. */
export type Point = { x: number; y: number };
export type Box = { left: number; top: number; width: number; height: number };
export type Viewport = { width: number; height: number };

/** How far past the screen's edge an attack from a card not on screen starts. */
export const EDGE_OUTSIDE = 48;

export const centre = (box: Box): Point => ({
  x: box.left + box.width / 2,
  y: box.top + box.height / 2,
});

/** Some of it is on the screen. */
export const onScreen = (box: Box, view: Viewport) =>
  box.width > 0 &&
  box.height > 0 &&
  box.left < view.width &&
  box.top < view.height &&
  box.left + box.width > 0 &&
  box.top + box.height > 0;

/** All of it is on the screen. */
export const wholeOnScreen = (box: Box, view: Viewport) =>
  box.left >= 0 &&
  box.top >= 0 &&
  box.left + box.width <= view.width &&
  box.top + box.height <= view.height;

/** An attack from no card on screen comes in from the side nearest its target, at its height. */
export const edgeStart = (target: Point, view: Viewport): Point => ({
  x: target.x < view.width / 2 ? -EDGE_OUTSIDE : view.width + EDGE_OUTSIDE,
  y: target.y,
});

/** The flight from one point to another: how far each way, and its heading in degrees. */
export function flight(from: Point, to: Point) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return { dx, dy, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
}

/** Where a strike starts and lands: the killer's card, else his side's chip, else an edge. */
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
  return { from: from ? centre(from) : edgeStart(end, view), to: end };
}

/** The first box of the candidates that is on the screen. */
export const firstOnScreen = (boxes: (Box | null | undefined)[], view: Viewport) =>
  boxes.find((box): box is Box => Boolean(box && onScreen(box, view))) ?? null;

/** Another player's strike brings his victim into view first, unless the reader is busy. */
export function scrollFirst({
  own,
  victim,
  view,
  busy,
}: {
  own: boolean;
  victim: Box | null;
  view: Viewport;
  busy: boolean;
}) {
  return !own && !busy && victim !== null && !wholeOnScreen(victim, view);
}
