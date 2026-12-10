import { useAccoladeRegistry } from "@/features/accolades/api/accolade-queries";
import Medal from "@/features/accolades/components/Medal";

import type { Box } from "./strike-geometry";

/**
 * The medals a kill earned, dropping onto the killer's card for a moment (William, 10 Dec 2026),
 * drawn by the accolades' own `Medal` from the registry. Loaded on its own, after the battle
 * screen, so the screen's first load carries none of the accolades' drawing.
 */
export function MedalDrop({ killer, box, codes }: { killer: string; box: Box; codes: string[] }) {
  const registry = useAccoladeRegistry();
  // beside a card's Kill button; a henchman's narrow tile at its top right
  const inset = box.width > 200 ? 104 : 40;
  return codes.map((code, index) => {
    const accolade = registry.get(code);
    if (!accolade) return null;
    return (
      // placed by its outer box; the drop moves the medal within it
      <div
        key={code}
        className="absolute left-0 top-0"
        style={{
          transform: `translate(${box.left + box.width - inset - index * 38}px, ${box.top - 6}px)`,
        }}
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
