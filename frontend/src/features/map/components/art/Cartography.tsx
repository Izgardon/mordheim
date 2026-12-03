import { compassRose } from "../../art/compass";
import { INK, PAPER } from "./palette";

const ROSE = compassRose();

function Compass({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={INK} strokeLinejoin="round">
      <circle r={62} fill={PAPER} fillOpacity={0.35} strokeWidth={1.4} />
      <circle r={59} fill="none" strokeWidth={0.6} />
      <circle r={54} fill="none" strokeWidth={0.9} />
      <path d={ROSE.ticks} strokeWidth={0.6} />
      <circle r={30} fill="none" strokeWidth={0.6} strokeDasharray="1.5 2" />
      {ROSE.points.map((point, i) => (
        <g key={i} strokeWidth={0.7}>
          <path d={point.lit} fill={PAPER} />
          <path d={point.shade} fill={INK} fillOpacity={0.85} />
        </g>
      ))}
      <circle r={3.2} fill={PAPER} strokeWidth={0.9} />
      <text y={-75} textAnchor="middle" fill={INK} stroke="none" fontSize={19} fontWeight={700}>
        N
      </text>
    </g>
  );
}

/** A curl of the scroll at one end of the cartouche. */
function curl(x: number, flip: 1 | -1) {
  const s = (v: number) => (x + v * flip).toFixed(1);
  return `M${s(0)} 58C${s(-18)} 58 ${s(-26)} 70 ${s(-26)} 86C${s(-26)} 104 ${s(-10)} 112 ${s(0)} 104C${s(8)} 98 ${s(4)} 86 ${s(-6)} 88C${s(-14)} 90 ${s(-12)} 100 ${s(-5)} 99`;
}

/** The title, on a scroll with curled ends and a ruled frame. */
function Cartouche() {
  return (
    <g stroke={INK} strokeLinejoin="round" strokeLinecap="round">
      <path
        d="M84 52H418V150H84Z"
        transform="translate(4 5)"
        fill={INK}
        fillOpacity={0.15}
        stroke="none"
      />
      <path
        d="M84 52C200 44 300 60 418 52V150C300 158 200 142 84 150Z"
        fill="#efe3c3"
        strokeWidth={1.6}
      />
      <path
        d="M94 60C200 54 300 68 408 60V142C300 150 200 136 94 142Z"
        fill="none"
        strokeWidth={0.6}
      />
      <path d={curl(84, 1)} fill="#e2d1a8" strokeWidth={1.4} />
      <path d={curl(418, -1)} fill="#e2d1a8" strokeWidth={1.4} />
      <text
        x={251}
        y={108}
        textAnchor="middle"
        fill={INK}
        stroke="none"
        fontSize={50}
        fontWeight={600}
      >
        Mordheim
      </text>
      <path d="M150 118H352M170 122H332" strokeWidth={0.6} />
      <text
        x={251}
        y={138}
        textAnchor="middle"
        fill={INK}
        stroke="none"
        fontSize={17}
        fontStyle="italic"
        fillOpacity={0.85}
      >
        City of the Damned
      </text>
      <path d="M232 70l19-6 19 6M244 72l7-3 7 3" fill="none" strokeWidth={0.8} />
    </g>
  );
}

/** A scale in paces, its bar in alternate black and white lengths. */
function ScaleBar({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={INK} fill={INK} fontSize={11}>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          x={i * 40}
          y={0}
          width={40}
          height={6}
          fill={i % 2 ? PAPER : INK}
          strokeWidth={0.8}
        />
      ))}
      <path d="M0 -4V10M200 -4V10M100 -3V9" strokeWidth={0.8} />
      {[0, 100, 200, 300, 400, 500].map((value, i) => (
        <text key={value} x={i * 40} y={22} textAnchor="middle" stroke="none">
          {value}
        </text>
      ))}
      <text x={100} y={-9} textAnchor="middle" stroke="none" fontStyle="italic" fontSize={13}>
        Paces
      </text>
    </g>
  );
}

/** The river's name, lettered along its course below the walls. */
function RiverName() {
  return (
    <>
      <path id="map-stir" d="M700 902C708 930 716 960 727 1000" fill="none" />
      <text fill="#34503f" fontSize={13} fontStyle="italic" letterSpacing={2.5} fillOpacity={0.9}>
        <textPath href="#map-stir">River Stir</textPath>
      </text>
    </>
  );
}

/** The map-maker's furniture: the title, the compass, the scale and the river's name. */
export default function Cartography() {
  return (
    <>
      <RiverName />
      <Cartouche />
      <Compass x={1480} y={880} />
      <ScaleBar x={100} y={930} />
    </>
  );
}
