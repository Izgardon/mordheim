import { Lozenge } from "@/components/ui/gem";

import type { SigilName } from "./heraldry";
import { Sigil } from "./Sigil";

/**
 * A roster section heading's mark: the raised banner's sigil in the theme's brass, as the lozenge
 * it stands in for (William, 6 Dec 2026: "lets also drop the heraldry colour from other places for
 * now, just keep it on banner"), else Forge's lozenge.
 */
export function SectionMark({ sigil }: { sigil?: SigilName | null }) {
  if (!sigil) return <Lozenge className="self-center" />;
  return (
    <span className="self-center text-brass" data-section-sigil={sigil}>
      <Sigil
        sigil={sigil}
        className="h-[22px] w-[22px] -translate-y-px max-[960px]:h-[18px] max-[960px]:w-[18px]"
      />
    </span>
  );
}
