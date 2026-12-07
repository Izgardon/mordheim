import { useId } from "react";

import { cn } from "@/lib/utils";

/** The wax by the hireling's metal: a hired sword's red-brown, a dramatis persona's silver. */
const WAX = {
  copper: { hi: "#c86a43", mid: "#8e3a22", deep: "#4a150b", press: "#3a0f07", lit: "#e08a62" },
  silver: { hi: "#eef0f3", mid: "#a2a8b1", deep: "#4b5058", press: "#30343a", lit: "#ffffff" },
} as const;

/** A pressed wax disc, its edge run out unevenly. */
const BLOB =
  "M30.3 16 30.2 18.2 28.1 19.9 26.5 21.3 26.3 23.5 25.8 25.8 23.8 26.7 21.6 27 20 28.4 18.3 30.4 16 30.5 14 28.7 12.3 27.5 10.1 27.7 7.9 27.2 6.9 25.1 6.3 23 4.5 21.8 2.2 20.5 1.8 18.3 3.1 16 3.7 14.1 3.2 11.8 3.6 9.7 5.8 8.6 7.7 7.7 8.5 5.7 9.5 3.2 11.6 2.5 14 3.3 16 3.2 18.2 2.2 20.4 2.6 21.7 4.8 22.8 6.6 25 7 27.4 7.7 28.2 9.8 28 12.1 28.8 14Z";

/** A small crown, pressed into the wax. */
const CROWN = "M11.4 20.2V13.2L13.9 15.9 16 11.8 18.1 15.9 20.6 13.2V20.2Z";

/**
 * A wax seal on a hireling's card (William, 7 Dec 2026: "make the unit cards clearer between
 * heroes, hench and hired swords"): our own drawing of a wax disc with an impressed ring and a
 * small crown, red-brown on a hired sword's card and silver on a dramatis persona's, pressed over
 * its top left corner where the copper or silver edge meets the top (open, just past its corner
 * plate). Decoration only: the type line says what he is.
 */
export default function WaxSeal({ metal, open }: { metal: "copper" | "silver"; open: boolean }) {
  const id = useId();
  const wax = WAX[metal];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-seal={metal}
      viewBox="0 0 32 32"
      className={cn(
        "pointer-events-none absolute -top-[11px] z-[2] h-6 w-6 drop-shadow-[0_2px_1px_rgba(0,0,0,0.7)]",
        // open, clear of the corner plate
        open ? "left-6" : "-left-[11px]"
      )}
    >
      <defs>
        <radialGradient id={id} cx=".38" cy=".32" r=".8">
          <stop offset="0" stopColor={wax.hi} />
          <stop offset=".55" stopColor={wax.mid} />
          <stop offset="1" stopColor={wax.deep} />
        </radialGradient>
      </defs>
      <path d={BLOB} fill={`url(#${id})`} stroke={wax.deep} strokeWidth=".6" />
      {/* the impression: a dark cut, lit on its lower edge */}
      <circle
        cx="16.4"
        cy="16.4"
        r="8.6"
        fill="none"
        stroke={wax.lit}
        strokeWidth=".8"
        opacity=".35"
      />
      <circle
        cx="16"
        cy="16"
        r="8.6"
        fill={wax.deep}
        fillOpacity=".25"
        stroke={wax.press}
        strokeWidth="1.1"
      />
      <path d={CROWN} transform="translate(.5 .5)" fill={wax.lit} opacity=".35" />
      <path d={CROWN} fill={wax.press} />
    </svg>
  );
}
