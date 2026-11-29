import type { AftermathStep } from "@/features/battles/types/battle-types";

import type { AftermathLocks } from "./aftermath-locks";

/** The Aftermath's steps in the order they unlock, and the URL's `?step=` naming one. */
export const STEP_ORDER: readonly AftermathStep[] = ["injuries", "xp", "explore"];
export const STEP_PARAM = "step";

/**
 * The steps a player may open (William, 29 Nov 2026: "if page hasnt been done you can only navigate
 * to the done/first page ... but when all done you can click and view whichever page you
 * clicked"): those already applied and the first one not yet, or every one once all are done.
 */
export function openSteps(locks: Pick<AftermathLocks, "applied">): Set<AftermathStep> {
  const next = STEP_ORDER.find((step) => !locks.applied.includes(step));
  return new Set(STEP_ORDER.filter((step) => locks.applied.includes(step) || step === next));
}

/** The step to show for `?step=`: the one named if it is open, else the first not yet applied. */
export function stepFromParam(
  value: string | null,
  locks: Pick<AftermathLocks, "applied">
): AftermathStep {
  const open = openSteps(locks);
  if (value && open.has(value as AftermathStep)) return value as AftermathStep;
  return STEP_ORDER.find((step) => !locks.applied.includes(step)) ?? STEP_ORDER[0];
}

/** The Aftermath's path opened on one step. */
export const stepPath = (aftermathPath: string, step: AftermathStep) =>
  `${aftermathPath}?${STEP_PARAM}=${step}`;

const LABELS: Record<AftermathStep, string> = {
  injuries: "Injuries",
  xp: "Experience",
  explore: "Explore",
};

/** The three steps as their chips show them: done, locked, and where each opens. */
export function stepChips(locks: Pick<AftermathLocks, "applied">, aftermathPath: string) {
  const open = openSteps(locks);
  return STEP_ORDER.map((tab) => ({
    tab,
    label: LABELS[tab],
    done: locks.applied.includes(tab),
    locked: !open.has(tab),
    href: stepPath(aftermathPath, tab),
  }));
}
