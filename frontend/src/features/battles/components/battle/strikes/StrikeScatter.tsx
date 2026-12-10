import { useMemo, type CSSProperties } from "react";

import { thrown, type ThrowSpec } from "./scatter-art";

type Piece = "spark" | "splinter" | "drop" | "mote";

/** One piece's shape, pointing out along +x from where it starts. */
function shape(piece: Piece, size: number, colour: string) {
  if (piece === "spark") {
    return (
      <path d={`M0 0 H${size * 2.6}`} stroke={colour} strokeWidth="1.6" strokeLinecap="round" />
    );
  }
  if (piece === "splinter") {
    const long = size * 2.4;
    return (
      <path
        className="strike-own-box"
        d={`M0 0 L${long} ${-size * 0.35} L${long * 0.85} ${size * 0.3} Z`}
        fill={colour}
      />
    );
  }
  if (piece === "drop") return <ellipse rx={size * 1.5} ry={size * 0.9} fill={colour} />;
  return <circle r={size} fill={colour} />;
}

/**
 * Sparks, splinters, drops or motes thrown out from a hit's middle, drawn inside its SVG (-50 to
 * 50 across): each turned to its heading, then thrown along it by styles/motion.css
 * (`strike-fly`), splinters spinning, drops landing and staying a while.
 */
export default function StrikeScatter({
  seed,
  piece,
  colours,
  spec,
}: {
  seed: number;
  piece: Piece;
  colours: string[];
  spec: ThrowSpec;
}) {
  const pieces = useMemo(() => thrown(seed, spec), [seed, spec]);
  return (
    <>
      {pieces.map((one, index) => (
        <g key={index} transform={`rotate(${one.turn})`}>
          <g
            className="strike-fly"
            data-spin={piece === "splinter" ? "" : undefined}
            data-lands={piece === "drop" ? "" : undefined}
            style={
              {
                "--near": `${one.near}px`,
                "--far": `${one.far}px`,
                "--spin": `${one.spin}deg`,
              } as CSSProperties
            }
          >
            {shape(piece, one.size, colours[index % colours.length])}
          </g>
        </g>
      ))}
    </>
  );
}
