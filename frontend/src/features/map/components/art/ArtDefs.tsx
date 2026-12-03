import { PIT } from "../../art/geography";
import { INK, PAPER, PAPER_EDGE } from "./palette";

const FURROWS = [0, 35, 90, -50];
const FIELDS = ["#dccb98", "#d0c48f", "#e2d1a2", "#cbbd8b"];
const HATCHED = [
  { id: "shade", tone: INK, opacity: 0.14, size: 3, line: 0.5 },
  { id: "roof-shade", tone: "#a8916b", opacity: 1, size: 2, line: 0.45 },
  { id: "slate-shade", tone: "#868069", opacity: 1, size: 2, line: 0.45 },
  { id: "tree-shade", tone: "#737a4b", opacity: 1, size: 2, line: 0.35 },
];
const COBBLES =
  "M0.3 0.3h2v1.5h-2zM2.8 0.3h2v1.5h-2zM1.5 2.2h2v1.5h-2zM4 2.2h1v1.5h-1zM0 2.2h1v1.5h-1z";
const COBBLED = [
  { id: "paving", tone: "#e4d6b3" },
  { id: "road", tone: "#f0e4c6" },
];
const STIPPLE = "M1 1.2h.6v.6h-.6zM4.6 2.4h.6v.6h-.6zM2.6 4.8h.6v.6h-.6zM6 5.6h.5v.5h-.5z";
const STIPPLED = [
  { id: "stipple", tone: "" },
  { id: "garden", tone: "#c9c08d" },
  { id: "sand", tone: "#ead8a8" },
];

/**
 * The patterns and gradients the drawing fills with: hatching for shade, furrows for the fields,
 * cobbles for the paving, stipple for grass and sand, the paper's browning and the Pit's scorch.
 */
export default function ArtDefs({ edge }: { edge: string }) {
  return (
    <defs>
      <radialGradient id="map-paper" cx="50%" cy="48%" r="72%">
        <stop offset="0%" stopColor={PAPER} />
        <stop offset="45%" stopColor="#e6d3a8" />
        <stop offset="75%" stopColor="#d4b47c" />
        <stop offset="100%" stopColor={PAPER_EDGE} />
      </radialGradient>
      <radialGradient id="map-scorch" cx={PIT.x} cy={PIT.y} r={210} gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#2a1a0e" stopOpacity={0.55} />
        <stop offset="50%" stopColor="#4a3220" stopOpacity={0.3} />
        <stop offset="100%" stopColor="#6b5236" stopOpacity={0} />
      </radialGradient>
      <linearGradient
        id="map-flap"
        x1="1472"
        y1="0"
        x2="1600"
        y2="112"
        gradientUnits="userSpaceOnUse"
      >
        <stop offset="0%" stopColor="#f2e4c2" />
        <stop offset="60%" stopColor="#dcc394" />
        <stop offset="100%" stopColor="#a87b45" />
      </linearGradient>
      <clipPath id="map-sheet">
        <path d={edge} />
      </clipPath>
      {HATCHED.map(({ id, tone, opacity, size, line }) => (
        <pattern
          key={id}
          id={`map-${id}`}
          width={size}
          height={size}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width={size} height={size} fill={tone} fillOpacity={opacity} />
          <path d={`M0 0.5H${size}`} stroke={INK} strokeWidth={line} strokeOpacity={0.5} />
        </pattern>
      ))}
      {FIELDS.map((tone, i) => (
        <pattern
          key={tone}
          id={`map-field-${i}`}
          width={4}
          height={3.2}
          patternUnits="userSpaceOnUse"
          patternTransform={`rotate(${FURROWS[i]})`}
        >
          <rect width={4} height={3.2} fill={tone} />
          <path d="M0 1.6H4" stroke="#7a6640" strokeWidth={0.45} strokeOpacity={0.55} />
        </pattern>
      ))}
      {COBBLED.map(({ id, tone }) => (
        <pattern key={id} id={`map-${id}`} width={5} height={4} patternUnits="userSpaceOnUse">
          <rect width={5} height={4} fill={tone} />
          <path d={COBBLES} fill="none" stroke={INK} strokeWidth={0.22} strokeOpacity={0.4} />
        </pattern>
      ))}
      {STIPPLED.map(({ id, tone }) => (
        <pattern key={id} id={`map-${id}`} width={7} height={7} patternUnits="userSpaceOnUse">
          {tone ? <rect width={7} height={7} fill={tone} /> : null}
          <path d={STIPPLE} fill={INK} fillOpacity={0.45} />
        </pattern>
      ))}
    </defs>
  );
}
