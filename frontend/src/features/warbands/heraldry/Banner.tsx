import { useId } from "react";

import { BANNER_ART, type BannerArt } from "./banner-art";
import { BONE } from "./colours";
import { sigilIcon, type BannerShape, type SigilName } from "./heraldry";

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
  /** Read out as an image when given; decorative otherwise. */
  label?: string;
  className?: string;
};

function Gradients({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-fall`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.5" />
      </linearGradient>
      <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="1" y2="0">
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
}: {
  id: string;
  d: string;
  evenodd?: boolean;
  colour: string;
}) {
  const rule = evenodd ? "evenodd" : undefined;
  return (
    <>
      <path d={d} fillRule={rule} style={{ fill: colour }} />
      <path d={d} fillRule={rule} fill={`url(#${id}-folds)`} />
      <path d={d} fillRule={rule} fill={`url(#${id}-sheen)`} />
      <path d={d} fillRule={rule} fill={`url(#${id}-fall)`} />
    </>
  );
}

/** The sigil on the cloth: its Game Icons drawing nested at the cloth's heart, in its own colour. */
function BannerSigil({ sigil, colour }: { sigil: SigilName; colour: string }) {
  const Icon = sigilIcon(sigil);
  return <Icon x="30" y="40" size="60" style={{ color: colour }} data-sigil={sigil} />;
}

/**
 * A warband's banner (heraldry, William, 6 Dec 2026): its shape dyed its field colour, shaded into
 * folds, with its sigil in its own colour, hung from a gilt rod, its fringe, tassels or pole in gilt;
 * the same drawing large beside the title on the web and small on a phone (William, 6 Dec 2026: "can
 * the banner be vertical on mobile too just short and to the left of the title").
 */
export function Banner({ shape, sigil, colour, sigilColour = BONE, label, className }: Props) {
  const id = useId().replace(/:/g, "");
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  const art: BannerArt = BANNER_ART[shape];
  return (
    <svg viewBox="-8 -14 136 234" className={className} data-banner={shape} {...a11y}>
      <Gradients id={id} />
      {art.pole ? <path d={art.pole} fill={`url(#${id}-gilt)`} /> : null}
      <Cloth id={id} d={art.cloth} evenodd={art.evenodd} colour={colour} />
      {art.cords ? <path d={art.cords} stroke={GILT[2]} strokeWidth="1.6" /> : null}
      {art.trim ? <path d={art.trim} fill={`url(#${id}-gilt)`} /> : null}
      {sigil ? <BannerSigil sigil={sigil} colour={sigilColour} /> : null}
      <rect x="-1" y="-8" width="122" height="7" rx="2" fill={`url(#${id}-gilt)`} />
      <circle cx="-3" cy="-4.5" r="4.5" fill={`url(#${id}-finial)`} />
      <circle cx="123" cy="-4.5" r="4.5" fill={`url(#${id}-finial)`} />
    </svg>
  );
}
