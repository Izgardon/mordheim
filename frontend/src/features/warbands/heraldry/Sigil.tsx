import { sigilArt, type SigilName } from "./heraldry";

/** A sigil's paths on its 100 x 100 box, in the colour (`currentColor`) the group around them sets. */
export function SigilMarks({ sigil }: { sigil: SigilName }) {
  return (
    <>
      {sigilArt(sigil).paths.map((path) =>
        path.stroke ? (
          <path
            key={path.d}
            d={path.d}
            fill="none"
            stroke="currentColor"
            strokeWidth={path.stroke}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <path key={path.d} d={path.d} fillRule={path.evenodd ? "evenodd" : undefined} />
        )
      )}
    </>
  );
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
