import { sigilArt, type SigilName } from "./heraldry";

/** A sigil's path on its 100 x 100 box, in the colour (`currentColor`) the group around it sets. */
export function SigilMarks({ sigil }: { sigil: SigilName }) {
  return <path d={sigilArt(sigil).d} fillRule="evenodd" />;
}

/** A warband's sigil alone, in the text's colour (`currentColor`); decorative unless labelled. */
export function Sigil({
  sigil,
  label,
  className,
}: {
  sigil: SigilName;
  label?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="currentColor"
      className={className}
      data-sigil={sigil}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <SigilMarks sigil={sigil} />
    </svg>
  );
}
