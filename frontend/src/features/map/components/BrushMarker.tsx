import { memo, useMemo } from "react";

import { cn } from "@/lib/utils";

import { brushRingPath, washPath } from "../brush-ring";

/* Painted on the map's paper: its inks keep their colours in the dark theme too (as MapArt's). */
const INK = "#1d130b";
const PAPER = "#f3e6c8";
const MARKED = "#d6332a";

/** The drawing's box about the ring's centre, room for the selected ring's wider stroke. */
const BOX = 26;

/**
 * A district's ring, painted: a pale halo under everything so it reads on any picture, then, held,
 * paper inside the ring and a small wash of the holder's `colour` on it (an empty ring shows the
 * map through it) with a paler bloom and a
 * darker edge, then the ink ring in one stroke. Selected, a
 * second, wider stroke in the accent rings it; marked in the editor's Connect tool, a red one
 * pulses. Its paths are the district's own (`seed`) and only re-made when that changes, and it
 * draws nothing new while the map pans.
 */
function BrushMarker({
  seed,
  colour,
  selected,
  marked,
}: {
  seed: number;
  /** The holder's colour; null while nobody holds it, and the ring stays empty. */
  colour: string | null;
  selected: boolean;
  marked: boolean;
}) {
  const shapes = useMemo(
    () => ({
      ring: brushRingPath(seed, { radius: 13.5, width: 3 }),
      ground: washPath(seed + 3, { radius: 12.4 }),
      wash: washPath(seed, { radius: 5.4 }),
      bloom: washPath(seed, { radius: 5.4, bloom: true }),
      outer: brushRingPath(seed + 7001, { radius: 17.5, width: 2.6 }),
    }),
    [seed]
  );
  const outer = selected ? "var(--color-accent)" : marked ? MARKED : null;

  return (
    <svg
      aria-hidden="true"
      viewBox={`${-BOX} ${-BOX} ${BOX * 2} ${BOX * 2}`}
      width={BOX * 2}
      height={BOX * 2}
      className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-visible"
    >
      <g fill="none" stroke={PAPER} strokeLinejoin="round" strokeOpacity={0.9} strokeWidth={2.4}>
        <path d={shapes.ring} />
        {outer ? <path d={shapes.outer} /> : null}
      </g>
      {colour ? (
        <>
          <path d={shapes.ground} fill={PAPER} fillOpacity={0.85} />
          <path d={shapes.wash} fill={colour} fillOpacity={0.85} />
          <path d={shapes.wash} fill="none" stroke={colour} strokeWidth={0.9} />
          <path d={shapes.bloom} fill={PAPER} fillOpacity={0.2} />
        </>
      ) : null}
      <path d={shapes.ring} fill={INK} />
      {outer ? (
        <path
          d={shapes.outer}
          fill={outer}
          className={cn(marked && !selected && "animate-pulse")}
        />
      ) : null}
    </svg>
  );
}

export default memo(BrushMarker);
