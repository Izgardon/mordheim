import { toast } from "sonner";

/**
 * What a battle write went ahead despite (a guide, not a gatekeeper): a busy player, a re-roll,
 * an unusual number, a unit that left the warband. Only the acting player's answer carries them.
 */
export type BattleWarning = {
  code: string;
  message: string;
  user_id?: number;
  unit_key?: string;
  [field: string]: unknown;
};

/**
 * A warning's words: the server's, but a unit that left the warband is worded neutrally, with the
 * unit's name as the page has it (the server's message says "his" for anyone).
 */
export function battleWarningText(warning: BattleWarning, unitName?: string) {
  if (warning.code === "unit_left_warband" && unitName) {
    return `${unitName} has left the warband, so their results were not applied.`;
  }
  return warning.message;
}

/** The warnings already shown on this page, by id and words: a draft's every save answers them again. */
const shown = new Set<string>();

/**
 * Shows each warning as a toast once; the write itself went through. A warning a later save answers
 * again in the same words stays quiet (William, 28 Nov 2026: "I keep getting that warning at the top
 * with every post battle navigation"); one whose words change shows again. `unitName` names a
 * warning's unit by its key (finalise: the draft's names).
 */
export function toastBattleWarnings(
  warnings: BattleWarning[] | undefined,
  unitName: (unitKey: string) => string | undefined = () => undefined
) {
  for (const warning of warnings ?? []) {
    const name = warning.unit_key ? unitName(warning.unit_key) : undefined;
    const id = `battle-warning-${warning.code}-${warning.user_id ?? warning.unit_key ?? ""}`;
    const text = battleWarningText(warning, name);
    if (shown.has(`${id}|${text}`)) continue;
    shown.add(`${id}|${text}`);
    toast.warning(text, { id });
  }
}
