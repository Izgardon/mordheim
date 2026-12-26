import { useId } from "react";

import {
  FAR,
  LANDMARKS_AT,
  MIDDLE,
  NAVE,
  NEAR,
  ROSE,
  SKYLINE_HEIGHT,
  SKYLINE_WIDTH,
  STAR,
  TAILS,
  TRACERY,
} from "./skyline-art";

/** The city's colours at dusk, and while it burns. */
const DUSK = {
  sky: ["#33261c", "#7d5636", "#94683f"],
  haze: "#8a6241",
  far: "#5a4231",
  nave: "#35271d",
  middle: "#211812",
  edge: "#7a5536",
  light: "#b98a54",
};
const BURNING: typeof DUSK = {
  sky: ["#4a2611", "#b85a1f", "#d9772b"],
  haze: "#c4672a",
  far: "#7a3d18",
  nave: "#3a1d0d",
  middle: "#24120a",
  edge: "#c4672a",
  light: "#f0a35e",
};

/** The comet's wyrdstone green (William, 24 Dec 2026), the theme's one: its tails, then its star. */
const COMET = { tail: "#62c46f", star: "#d9f7d6" };

/** Mordheim's skyline under the twin-tailed comet, filling its box; alight while `burning`. */
export default function CitySkyline({ burning }: { burning: boolean }) {
  const id = useId().replace(/:/g, "");
  const ink = burning ? BURNING : DUSK;
  return (
    <svg
      viewBox={`0 0 ${SKYLINE_WIDTH} ${SKYLINE_HEIGHT}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      data-skyline={burning ? "burning" : "dusk"}
      className="h-full w-full"
    >
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#14110f" />
          <stop offset=".42" stopColor={ink.sky[0]} />
          <stop offset=".72" stopColor={ink.sky[1]} />
          <stop offset="1" stopColor={ink.sky[2]} />
        </linearGradient>
        <linearGradient id={`${id}-haze`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={ink.haze} stopOpacity="0" />
          <stop offset="1" stopColor={ink.haze} stopOpacity=".34" />
        </linearGradient>
        <linearGradient id={`${id}-tail`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor={COMET.tail} />
          <stop offset="1" stopColor={COMET.tail} stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width={SKYLINE_WIDTH} height={SKYLINE_HEIGHT} fill={`url(#${id}-sky)`} />
      <g transform={`translate(${LANDMARKS_AT} 0)`}>
        <path d={TAILS[0]} fill={`url(#${id}-tail)`} opacity=".8" />
        <path d={TAILS[1]} fill={`url(#${id}-tail)`} opacity=".5" />
        <path d={STAR} fill={COMET.star} />
      </g>
      <path d={FAR.outline} fill={ink.far} />
      <rect y="120" width={SKYLINE_WIDTH} height="140" fill={`url(#${id}-haze)`} />
      <g transform={`translate(${LANDMARKS_AT} 0)`}>
        <path d={NAVE} fill={ink.nave} />
        <path d={ROSE} fill={ink.light} />
        <path d={TRACERY} stroke={ink.nave} strokeWidth="1.6" />
      </g>
      <path d={MIDDLE.outline} fill={ink.middle} />
      <path d={MIDDLE.edges} fill="none" stroke={ink.edge} strokeOpacity=".55" />
      <rect y="170" width={SKYLINE_WIDTH} height="90" fill={`url(#${id}-haze)`} opacity=".5" />
      <path d={MIDDLE.windows} fill={ink.light} />
      <path d={NEAR.outline} fill="#0f0c0a" />
    </svg>
  );
}
