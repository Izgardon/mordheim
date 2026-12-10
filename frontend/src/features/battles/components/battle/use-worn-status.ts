import { useRef } from "react";

import type { BattleUnitView, UnitStatus } from "./battle-units";

/** How a model's tile looks, and what its status reads, while it may be going down. */
export type Worn = { look: UnitStatus; label: UnitStatus };

/**
 * A henchman's tile holds its look as he goes out of action (William, 10 Dec 2026: "fix the
 * henchmen tiles too"), as a hero's card holds its stat line: while his strike plays (`falling`)
 * or his out of action is only tapped to here, the tile keeps the status it last wore before it,
 * and turns out of action once the blood and the crack have played. A tap to out of action reads
 * so on the tile at once (the taps must say where they stand) and keeps reading so through the
 * strike; another player's kill reads as before until it lands.
 */
export function useWornStatus(falling: (key: string) => boolean) {
  const before = useRef(new Map<string, UnitStatus>());
  const saidOut = useRef(new Set<string>());
  return (member: BattleUnitView): Worn => {
    const key = member.unit.key;
    const out = member.status === "out_of_action";
    const holding = out && (member.tapped === true || falling(key));
    if (!holding) {
      saidOut.current.delete(key);
      if (!out) before.current.set(key, member.status);
      return { look: member.status, label: member.status };
    }
    if (member.tapped) saidOut.current.add(key);
    const look = before.current.get(key) ?? "standing";
    return { look, label: saidOut.current.has(key) ? member.status : look };
  };
}
