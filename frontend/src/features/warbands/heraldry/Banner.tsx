import { useId } from "react";

import { BANNER_ART, type BannerArt } from "./banner-art";
import { GILT_FITTINGS, METALS } from "./banner-fittings";
import { FittingPart, MetalGradients } from "./BannerFittings";
import { BONE } from "./colours";
import { sigilIcon, type BannerShape, type SigilName } from "./heraldry";

const SIGIL_AT = { x: 30, y: 40, size: 60 };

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
      <MetalGradients id={id} />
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
function BannerSigil({
  sigil,
  colour,
  at,
}: {
  sigil: SigilName;
  colour: string;
  at: typeof SIGIL_AT;
}) {
  const Icon = sigilIcon(sigil);
  return (
    <Icon
      x={String(at.x)}
      y={String(at.y)}
      size={String(at.size)}
      style={{ color: colour }}
      data-sigil={sigil}
    />
  );
}

/**
 * A warband's banner (heraldry, William, 6 Dec 2026): its shape dyed its field colour, shaded into
 * folds, with its sigil in its own colour, hung from its fittings (a gilt rod, or an evil shape's own
 * bar and top, William, 11 Dec 2026), its fringe, tassels or pole in gilt;
 * the same drawing large beside the title on the web and small on a phone (William, 6 Dec 2026: "can
 * the banner be vertical on mobile too just short and to the left of the title").
 */
export function Banner({ shape, sigil, colour, sigilColour = BONE, label, className }: Props) {
  const id = useId().replace(/:/g, "");
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };
  const art: BannerArt = BANNER_ART[shape];
  const fittings = art.fittings ?? GILT_FITTINGS;
  return (
    <svg viewBox="-8 -14 136 234" className={className} data-banner={shape} {...a11y}>
      <Gradients id={id} />
      {art.pole ? <path d={art.pole} fill={`url(#${id}-gilt)`} /> : null}
      <Cloth id={id} d={art.cloth} evenodd={art.evenodd} colour={colour} />
      {art.cords ? <path d={art.cords} stroke={METALS.gilt[2]} strokeWidth="1.6" /> : null}
      {art.trim ? <path d={art.trim} fill={`url(#${id}-gilt)`} /> : null}
      {fittings.hung ? <FittingPart id={id} part="hung" fittings={fittings.hung} /> : null}
      {sigil ? <BannerSigil sigil={sigil} colour={sigilColour} at={art.sigil ?? SIGIL_AT} /> : null}
      <FittingPart id={id} part="bar" fittings={fittings.bar} />
      <FittingPart id={id} part="top" fittings={fittings.top} />
    </svg>
  );
}
