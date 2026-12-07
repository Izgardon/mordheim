import { sigilIcon, type SigilName } from "./heraldry";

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
  const Icon = sigilIcon(sigil);
  return (
    <Icon
      className={className}
      data-sigil={sigil}
      focusable="false"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    />
  );
}
