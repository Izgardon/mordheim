import { useEffect } from "react";
import { toast } from "sonner";

import { capitalDice } from "@/lib/dice";
import { setOwnDiceColour, showRoll } from "@/lib/dice-3d";
import { dice3dEnabled } from "@/lib/dice-3d/settings";
import { useCampaignDiceRolls, type DiceRolled } from "@/lib/realtime";
import { useAppStore } from "@/stores/app-store";

/** Whether the reader is typing (a field, a box, an editor has the focus): no dice over his words. */
export function typingNow() {
  const active = document.activeElement as HTMLElement | null;
  if (!active) return false;
  const tag = active.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || active.isContentEditable;
}

/** How another player's roll shows: thrown on screen, a toast, or nothing (the page is hidden). */
export function showOthersRoll(roll: DiceRolled) {
  if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
  const who = [roll.player, roll.warband].filter(Boolean).join(" · ");
  const dice = capitalDice(roll.dice);
  if (dice3dEnabled() && !typingNow()) {
    showRoll({ dice, values: roll.rolls, who, reason: roll.reason, colour: roll.dice_color });
    return;
  }
  toast(`${who} rolled ${dice}: ${roll.total}`, roll.reason ? { description: roll.reason } : {});
}

/**
 * The table's dice for the signed-in player: his warband's dice colour for his own rolls, and the
 * other members' rolls of the dice roller (`dice.rolled`) thrown on his screen too, or a toast with
 * the numbers while dice are off on this device or he is typing. His own warband's never come back
 * to him (he threw them already).
 */
export function useDiceTable(campaignId: number | null) {
  const { warband } = useAppStore();
  const colour = warband?.dice_color;
  const ownId = warband?.id;
  useEffect(() => setOwnDiceColour(colour), [colour]);
  useCampaignDiceRolls(campaignId, (roll) => {
    if (roll.warband_id !== ownId) showOthersRoll(roll);
  });
}
