import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";

import {
  centreOn,
  fitView,
  keepInFrame,
  openingView,
  panBy,
  pinchView,
  twoFingers,
  zoomAt,
  zoomLimits,
  type Point,
  type Size,
  type View,
} from "../map-geometry";

/** What sits over the frame and keeps its own pointer and wheel (the panel, the zoom buttons). */
const onOverlay = (target: EventTarget | null) =>
  target instanceof Element && target.closest("[data-map-overlay]") !== null;

/** A press that moves less than this is a tap (it reaches the marker under it), not a drag. */
const TAP_SLOP = 5;

type Gesture = { start: View; from: ReturnType<typeof twoFingers> } | null;

/**
 * Pan and zoom for the map's frame, by pointer events alone (mouse, pen and fingers): a drag pans,
 * two fingers pinch, the wheel (and a trackpad's pinch) zooms about the pointer. Taps fall through
 * to what was pressed: the frame only takes the pointer once a drag has begun. The view refits when
 * the frame or the picture changes size.
 */
export function usePanZoom(width: number, height: number) {
  const world = useMemo<Size>(() => ({ width, height }), [width, height]);
  // a callback ref: the frame comes and goes with the map's data, and the listeners follow it
  const [element, frameRef] = useState<HTMLDivElement | null>(null);
  const [frame, setFrame] = useState<Size | null>(null);
  const [view, setView] = useState<View | null>(null);
  const pointers = useRef(new Map<number, Point>());
  const pressed = useRef<Point | null>(null);
  const gesture = useRef<Gesture>(null);
  const fit = frame ? fitView(frame, world) : null;
  const limits = zoomLimits(fit?.scale ?? 1);

  useEffect(() => {
    if (!element) return;
    const measure = () => setFrame({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  // a new frame size or a new picture: start from the whole picture again
  useEffect(() => {
    if (frame && frame.width > 0) setView(openingView(frame, world));
  }, [frame, world]);

  const settle = useCallback(
    (next: View) => (frame ? keepInFrame(next, frame, world) : next),
    [frame, world]
  );

  const local = (event: { clientX: number; clientY: number }): Point => {
    const box = element?.getBoundingClientRect();
    return { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) };
  };

  // the wheel's listener is the browser's own (React's can't prevent the page scrolling), reading
  // the latest limits through a ref so it is added once
  const zoomRef = useRef({ settle, limits });
  useEffect(() => {
    zoomRef.current = { settle, limits };
  });
  useEffect(() => {
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      if (onOverlay(event.target)) return;
      event.preventDefault();
      const box = element.getBoundingClientRect();
      const at = { x: event.clientX - box.left, y: event.clientY - box.top };
      const factor = Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015));
      const { settle: keep, limits: range } = zoomRef.current;
      setView((now) => (now ? keep(zoomAt(now, factor, at, range)) : now));
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, [element]);

  const begin = (start: View) => {
    const [a, b] = [...pointers.current.values()];
    gesture.current = b ? { start, from: twoFingers(a, b) } : null;
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if ((event.pointerType === "mouse" && event.button !== 0) || onOverlay(event.target)) return;
    pointers.current.set(event.pointerId, local(event));
    pressed.current = local(event);
    if (view) begin(view);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const last = pointers.current.get(event.pointerId);
    if (!last || !view) return;
    const now = local(event);
    const start = pressed.current;
    if (start && Math.hypot(now.x - start.x, now.y - start.y) < TAP_SLOP) return;
    if (start) {
      // a drag from here on: the frame takes the pointer, so no tap reaches the marker under it
      pressed.current = null;
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    pointers.current.set(event.pointerId, now);
    const fingers = [...pointers.current.values()];
    if (fingers.length >= 2 && gesture.current) {
      const pinch = gesture.current;
      setView(
        settle(pinchView(pinch.start, pinch.from, twoFingers(fingers[0], fingers[1]), limits))
      );
    } else {
      setView(settle(panBy(view, now.x - last.x, now.y - last.y)));
    }
  };

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    pressed.current = null;
    if (view) begin(view);
  };

  const zoomBy = (factor: number) => {
    if (view && frame)
      setView(settle(zoomAt(view, factor, { x: frame.width / 2, y: frame.height / 2 }, limits)));
  };

  /** A point of the picture brought to the middle of `area` (the frame by default), zoomed in a little unless `zoomIn` is off. */
  const focus = (point: Point, area?: Size & Point, zoomIn = true) => {
    if (!view || !frame || !fit) return;
    const scale = zoomIn ? Math.max(view.scale, Math.min(fit.scale * 1.8, limits.max)) : view.scale;
    setView(settle(centreOn(view, point, area ?? { x: 0, y: 0, ...frame }, scale)));
  };

  return {
    frameRef,
    frame,
    view,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
    },
    zoomBy,
    fitAll: () => fit && setView(fit),
    focus,
    local,
  };
}

export type PanZoom = ReturnType<typeof usePanZoom>;
