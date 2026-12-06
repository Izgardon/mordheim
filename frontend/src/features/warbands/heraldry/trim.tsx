import { createContext, useContext, type CSSProperties } from "react";

import { Lozenge } from "@/components/ui/gem";

import { bannerColour, markColour } from "./colours";
import { heraldryOf, type SigilName } from "./heraldry";
import { Sigil } from "./Sigil";
import "./trim.css";

type SectionMark = { sigil: SigilName; colour: string } | null;

/** The raised banner's sigil for the warband page's section headings; null with none raised. */
const SectionMarkContext = createContext<SectionMark>(null);

type HeraldryFields = {
  banner?: string;
  sigil?: string;
  sigil_color?: string;
  dice_color?: string | null;
};

/**
 * The warband page's heraldry (William, 6 Dec 2026, "Banner + tinted trim"), once a banner is
 * raised: its colour on the page's root (`--warband-colour`, read by trim.css to tint the iron
 * plates' corners, the cards' edges and the facts band) and its sigil for the roster headings.
 * With none raised the page stays plain Forge.
 */
export function WarbandTrim({
  warband,
  children,
}: {
  warband: HeraldryFields;
  children: React.ReactNode;
}) {
  const raised = heraldryOf(warband);
  if (!raised) return <div className="flex flex-col gap-6">{children}</div>;
  const style = { "--warband-colour": bannerColour(warband.dice_color) } as CSSProperties;
  const mark = raised.sigil
    ? { sigil: raised.sigil, colour: markColour(warband.sigil_color, warband.dice_color) }
    : null;
  return (
    <SectionMarkContext.Provider value={mark}>
      <div data-warband-trim="" style={style} className="flex flex-col gap-6">
        {children}
      </div>
    </SectionMarkContext.Provider>
  );
}

/** A roster section heading's mark: the warband's sigil in its colour, else Forge's lozenge. */
export function SectionMark() {
  const mark = useContext(SectionMarkContext);
  if (!mark) return <Lozenge className="self-center" />;
  return (
    <span className="self-center" style={{ color: mark.colour }} data-section-sigil={mark.sigil}>
      <Sigil
        sigil={mark.sigil}
        className="h-[22px] w-[22px] -translate-y-px max-[960px]:h-[18px] max-[960px]:w-[18px]"
      />
    </span>
  );
}
