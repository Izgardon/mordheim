import { METALS, type Fitting, type Metal } from "./banner-fittings";

const LINEAR: Metal[] = ["gilt", "iron", "bone"];

/** Each metal's gradient, lit from above (the finial's from its heart), named under the banner's id. */
export function MetalGradients({ id }: { id: string }) {
  const [light, , dark] = METALS.finial;
  return (
    <>
      {LINEAR.map((metal) => (
        <linearGradient key={metal} id={`${id}-${metal}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={METALS[metal][0]} />
          <stop offset="0.6" stopColor={METALS[metal][1]} />
          <stop offset="1" stopColor={METALS[metal][2]} />
        </linearGradient>
      ))}
      <radialGradient id={`${id}-finial`}>
        <stop offset="0.55" stopColor={light} />
        <stop offset="1" stopColor={dark} />
      </radialGradient>
    </>
  );
}

/** One part of the fittings (the bar, the top, what hangs), each path in its metal. */
export function FittingPart({
  id,
  part,
  fittings,
}: {
  id: string;
  part: string;
  fittings: Fitting[];
}) {
  return (
    <g data-fitting={part}>
      {fittings.map((fitting) =>
        fitting.line ? (
          <path
            key={fitting.d}
            d={fitting.d}
            fill="none"
            stroke={METALS[fitting.metal][1]}
            strokeWidth={fitting.line}
            strokeLinecap="round"
            data-metal={fitting.metal}
          />
        ) : (
          <path
            key={fitting.d}
            d={fitting.d}
            fillRule={fitting.evenodd ? "evenodd" : undefined}
            fill={`url(#${id}-${fitting.metal})`}
            data-metal={fitting.metal}
          />
        )
      )}
    </g>
  );
}
