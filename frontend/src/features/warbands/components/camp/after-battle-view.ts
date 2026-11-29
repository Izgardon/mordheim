import { useState } from "react";

/** How the After the battle section stands for one battle: open, closed, or dismissed for good. */
export type AfterBattleView = "open" | "closed" | "dismissed";

const keyOf = (battleId: number) => `after-battle:${battleId}`;

/** The viewer's own choice for this battle, remembered in this browser (a convenience only). */
export function readAfterBattleView(battleId: number): AfterBattleView {
  try {
    const stored = window.localStorage.getItem(keyOf(battleId));
    return stored === "closed" || stored === "dismissed" ? stored : "open";
  } catch {
    return "open";
  }
}

function writeAfterBattleView(battleId: number, view: AfterBattleView) {
  try {
    window.localStorage.setItem(keyOf(battleId), view);
  } catch {
    // private window or blocked storage: the choice lasts this visit only
  }
}

/** The section's state for one battle, kept as the viewer changes it. */
export function useAfterBattleView(battleId: number) {
  const [view, setView] = useState<AfterBattleView>(() => readAfterBattleView(battleId));
  const change = (next: AfterBattleView) => {
    writeAfterBattleView(battleId, next);
    setView(next);
  };
  return { view, change };
}
