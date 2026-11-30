import { memo } from "react";

import {
  BRIDGE,
  GATES,
  HAMLETS,
  ISLAND,
  PIT,
  blocksPath,
  hamletPath,
  riverPath,
  seeded,
  streetsPath,
  towers,
  tornEdgePath,
  wallPath,
  wallPoint,
  WALL,
} from "../art-shapes";
import { ART_SIZE } from "../map-geometry";

/* A map is a thing drawn on paper: its inks keep their colours in the dark theme too. */
const INK = "#4a3522";
const PAPER = "#ecdfc0";
const PAPER_EDGE = "#d2b98c";
const HOUSE = "#c8b08a";
const WATER = "#a9b8a6";

const SHAPES = {
  edge: tornEdgePath(),
  wall: wallPath(),
  towers: towers(),
  blocks: blocksPath(),
  streets: streetsPath(),
  river: riverPath(),
  hamlets: HAMLETS.map((centre, i) => hamletPath(centre, seeded(200 + i))).join(""),
};

/** The gatehouse on the wall in the gate district's direction. */
function gatehouse(name: string) {
  const gate = GATES[name];
  return wallPoint(Math.atan2((gate.y - WALL.cy) / WALL.ry, (gate.x - WALL.cx) / WALL.rx));
}

function Compass({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={INK} fill="none" strokeWidth={1.5}>
      <circle r={46} />
      <circle r={38} strokeWidth={0.8} />
      <path d="M0 -60 L9 0 L0 60 L-9 0 Z" fill={INK} fillOpacity={0.85} />
      <path d="M-60 0 L0 -9 L60 0 L0 9 Z" fill={PAPER} />
      <text y={-66} textAnchor="middle" fill={INK} stroke="none" fontSize={18} fontWeight={700}>
        N
      </text>
    </g>
  );
}

/**
 * The app's own drawing of the city of Mordheim (William, 30 Nov 2026: original art, never a
 * copy): a torn parchment sheet, the walled city split by the river Stir with Middle Bridge and
 * The Rock's island, the crater of the Pit, its blocks and streets, the gates and the hamlets of
 * Sigmar Haven and Brigandsburg outside, and a compass. Drawn once on the 1600 × 1000 sheet.
 */
function MapArt({ plain = false }: { plain?: boolean }) {
  return (
    <svg
      viewBox={`0 0 ${ART_SIZE.width} ${ART_SIZE.height}`}
      width={ART_SIZE.width}
      height={ART_SIZE.height}
      aria-hidden="true"
      className="block select-none font-display"
    >
      <defs>
        <radialGradient id="map-paper" cx="50%" cy="48%" r="70%">
          <stop offset="0%" stopColor={PAPER} />
          <stop offset="75%" stopColor="#e2d1aa" />
          <stop offset="100%" stopColor={PAPER_EDGE} />
        </radialGradient>
        <clipPath id="map-sheet">
          <path d={SHAPES.edge} />
        </clipPath>
        <radialGradient id="map-pit" r="50%">
          <stop offset="0%" stopColor="#3a2a1c" stopOpacity={0.75} />
          <stop offset="70%" stopColor="#6b5236" stopOpacity={0.35} />
          <stop offset="100%" stopColor={PAPER} stopOpacity={0} />
        </radialGradient>
      </defs>
      <path d={SHAPES.edge} fill="url(#map-paper)" stroke="#8a6a3e" strokeWidth={3} />
      {plain ? null : (
        <g strokeLinecap="round" strokeLinejoin="round" clipPath="url(#map-sheet)">
          {/* stains, as an old sheet has */}
          <g fill="#b08d55" fillOpacity={0.08}>
            <circle cx={260} cy={830} r={90} />
            <circle cx={1420} cy={190} r={120} />
            <circle cx={1180} cy={930} r={60} />
          </g>
          {/* the roads out to the hamlets */}
          <path
            d={`M${GATES["East Gate"].x} ${GATES["East Gate"].y}C1400 640 1440 670 1512 660M850 160C880 120 930 100 963 83`}
            fill="none"
            stroke={INK}
            strokeWidth={2}
            strokeDasharray="7 6"
            strokeOpacity={0.7}
          />
          <path d={SHAPES.hamlets} fill={HOUSE} stroke={INK} strokeWidth={1} />
          <path d={SHAPES.wall} fill="#e5d5b0" stroke="none" />
          <path d={SHAPES.blocks} fill={HOUSE} stroke={INK} strokeWidth={0.8} strokeOpacity={0.8} />
          <path d={SHAPES.streets} fill="none" stroke="#e5d5b0" strokeWidth={9} />
          <circle cx={PIT.x} cy={PIT.y} r={92} fill="url(#map-pit)" />
          <circle
            cx={PIT.x}
            cy={PIT.y}
            r={52}
            fill="none"
            stroke={INK}
            strokeWidth={1.2}
            strokeDasharray="3 5"
          />
          {/* the river Stir: its banks in ink, its water over them */}
          <path d={SHAPES.river} fill="none" stroke={INK} strokeWidth={58} />
          <path d={SHAPES.river} fill="none" stroke={WATER} strokeWidth={52} />
          <path
            d={SHAPES.river}
            fill="none"
            stroke="#8fa08c"
            strokeWidth={1.2}
            strokeDasharray="14 22"
          />
          <ellipse
            cx={ISLAND.x}
            cy={ISLAND.y}
            rx={ISLAND.rx}
            ry={ISLAND.ry}
            fill="#cdb48a"
            stroke={INK}
            strokeWidth={2}
          />
          <rect
            x={BRIDGE.x - 40}
            y={BRIDGE.y - 9}
            width={80}
            height={18}
            fill="#b89a6a"
            stroke={INK}
            strokeWidth={2}
          />
          {/* the walls, their towers and gatehouses */}
          <path d={SHAPES.wall} fill="none" stroke={INK} strokeWidth={7} />
          <path d={SHAPES.wall} fill="none" stroke="#e5d5b0" strokeWidth={2} />
          <g fill="#d9c49c" stroke={INK} strokeWidth={2}>
            {SHAPES.towers.map((tower, i) => (
              <circle key={i} cx={tower.x} cy={tower.y} r={8} />
            ))}
            {Object.keys(GATES).map((name) => {
              const at = gatehouse(name);
              return <rect key={name} x={at.x - 15} y={at.y - 15} width={30} height={30} />;
            })}
          </g>
          <Compass x={1480} y={880} />
          <g fill={INK}>
            <text x={70} y={92} fontSize={54} fontWeight={600}>
              Mordheim
            </text>
            <text x={74} y={124} fontSize={20} fontStyle="italic" fillOpacity={0.8}>
              City of the Damned
            </text>
          </g>
        </g>
      )}
    </svg>
  );
}

export default memo(MapArt);
