import { useAccoladeRegistry } from "@/features/accolades/api/accolade-queries";
import Medal from "@/features/accolades/components/Medal";

import type { Box } from "./strike-geometry";

/** A medal's width (the accolades' `w-9`) and the room between two side by side. */
const MEDAL = 36;
const GAP = 8;

/**
 * The medals a kill earned, appearing in the middle of the killer's card for a moment (William,
 * 10 Dec 2026: "just make it central on the card and more appear than drop down"), drawn by the
 * accolades' own `Medal` from the registry. Loaded on its own, after the battle screen, so the
 * screen's first load carries none of the accolades' drawing.
 */
export function MedalDrop({ killer, box, codes }: { killer: string; box: Box; codes: string[] }) {
  const registry = useAccoladeRegistry();
  const shown = codes.flatMap((code) => {
    const accolade = registry.get(code);
    return accolade ? [accolade] : [];
  });
  const row = shown.length * MEDAL + (shown.length - 1) * GAP;
  const left = box.left + box.width / 2 - row / 2;
  // the medal hangs from its ribbon, so its middle sits a little above the card's
  const top = box.top + box.height / 2 - MEDAL * 0.9;
  return shown.map((accolade, index) => {
    const { code } = accolade;
    return (
      // placed by its outer box; it comes up in place within it
      <div
        key={code}
        className="absolute left-0 top-0"
        style={{ transform: `translate(${left + index * (MEDAL + GAP)}px, ${top}px)` }}
      >
        <div data-strike-medal={code} className="strike-piece strike-medal">
          <Medal
            tier={accolade.tier}
            theme={accolade.theme}
            icon={accolade.icon}
            seed={`${code}:${killer}`}
            className="w-9"
          />
        </div>
      </div>
    );
  });
}

/** Reads the registry as the battle screen opens, so a medal is drawn the moment its kill lands. */
export function WarmMedals() {
  useAccoladeRegistry();
  return null;
}
