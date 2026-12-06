import { useId } from "react";

import { BANNER_ART, STREAMERS, type BannerArt, type StreamerArt } from "./banner-art";
import { BONE } from "./colours";
import type { BannerShape, SigilName } from "./heraldry";
import { SigilMarks } from "./Sigil";

/** The rod's, the pole's and the trim's gilt. */
const GILT = ["#f0d48d", "#9a7631", "#5c4519"] as const;
const FINIAL = ["#f6dc95", "#7a5a20"] as const;

type Props = {
  shape: BannerShape;
  /** Null: a plain field. */
  sigil: SigilName | null;
  /** The field's colour, any CSS colour: the warband's (`bannerColour`). */
  colour: string;
  /** The sigil's colour (`sigilColour`); bone when left out. */
  sigilColour?: string;
  /** The web's banner hung from a gilt rod, or a phone's short streamer above the name. */
  variant: "hanging" | "streamer";
  /** Read out as an image when given; decorative otherwise. */
  label?: string;
  className?: string;
};

function Gradients({ id, across }: { id: string; across: boolean }) {
  const [x2, y2] = across ? ["1", "0"] : ["0", "1"];
  return (
    <defs>
      <linearGradient id={`${id}-fall`} x1="0" y1="0" x2={x2} y2={y2}>
        <stop offset="0" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.5" />
      </linearGradient>
      <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2={y2} y2={x2}>
        <stop offset="0" stopColor="#000" stopOpacity="0.3" />
        <stop offset="0.3" stopColor="#fff" stopOpacity="0.12" />
        <stop offset="0.55" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.3" />
      </linearGradient>
      <linearGradient id={`${id}-gilt`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={GILT[0]} />
        <stop offset="0.6" stopColor={GILT[1]} />
        <stop offset="1" stopColor={GILT[2]} />
      </linearGradient>
      <radialGradient id={`${id}-finial`}>
        <stop offset="0.55" stopColor={FINIAL[0]} />
        <stop offset="1" stopColor={FINIAL[1]} />
      </radialGradient>
      <pattern id={`${id}-folds`} width="26" height="10" patternUnits="userSpaceOnUse">
        <rect width="2" height="10" fill="#000" fillOpacity="0.16" />
      </pattern>
    </defs>
  );
}

/** The cloth in its colour, shaded into folds and a sheen. */
function Cloth({
  id,
  d,
  evenodd,
  colour,
  folds,
}: {
  id: string;
  d: string;
  evenodd?: boolean;
  colour: string;
  folds: boolean;
}) {
  const rule = evenodd ? "evenodd" : undefined;
  return (
    <>
      <path d={d} fillRule={rule} style={{ fill: colour }} />
      {folds ? <path d={d} fillRule={rule} fill={`url(#${id}-folds)`} /> : null}
      <path d={d} fillRule={rule} fill={`url(#${id}-sheen)`} />
      <path d={d} fillRule={rule} fill={`url(#${id}-fall)`} />
    </>
  );
}

/**
 * A warband's banner (heraldry, William, 6 Dec 2026): its shape dyed its field colour, shaded into
 * folds, with its sigil in its own colour. Hanging, from a gilt rod, its fringe, tassels or pole in
 * gilt; as a streamer (`banner-art.ts` says which streamer a shape flies), the sigil at its hoist.
 */
export function Banner({
  shape,
  sigil,
  colour,
  sigilColour = BONE,
  variant,
  label,
  className,
}: Props) {
  const id = useId().replace(/:/g, "");
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  const common = { className, "data-banner": shape, "data-variant": variant, ...a11y };
  const art: BannerArt = BANNER_ART[shape];
  const mark = (transform: string) =>
    sigil ? (
      <g
        transform={transform}
        fill="currentColor"
        style={{ color: sigilColour }}
        data-sigil={sigil}
      >
        <SigilMarks sigil={sigil} />
      </g>
    ) : null;
  if (variant === "streamer") {
    const streamer: StreamerArt = STREAMERS[art.streamer];
    return (
      <svg viewBox="0 0 300 40" {...common}>
        <Gradients id={id} across />
        <Cloth
          id={id}
          d={streamer.cloth}
          evenodd={streamer.evenodd}
          colour={colour}
          folds={false}
        />
        {streamer.trim ? <path d={streamer.trim} fill={`url(#${id}-gilt)`} /> : null}
        {mark("translate(10 5) scale(0.3)")}
      </svg>
    );
  }
  return (
    <svg viewBox="-8 -14 136 234" {...common}>
      <Gradients id={id} across={false} />
      {art.pole ? <path d={art.pole} fill={`url(#${id}-gilt)`} /> : null}
      <Cloth id={id} d={art.cloth} evenodd={art.evenodd} colour={colour} folds />
      {art.cords ? <path d={art.cords} stroke={GILT[2]} strokeWidth="1.6" /> : null}
      {art.trim ? <path d={art.trim} fill={`url(#${id}-gilt)`} /> : null}
      {mark("translate(30 40) scale(0.6)")}
      <rect x="-1" y="-8" width="122" height="7" rx="2" fill={`url(#${id}-gilt)`} />
      <circle cx="-3" cy="-4.5" r="4.5" fill={`url(#${id}-finial)`} />
      <circle cx="123" cy="-4.5" r="4.5" fill={`url(#${id}-finial)`} />
    </svg>
  );
}
