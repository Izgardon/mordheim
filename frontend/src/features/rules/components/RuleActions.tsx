import { Button } from "@/components/ui/button";

import type { useCampaignRuleWrites } from "../hooks/useCampaignRuleWrites";
import { movedIds } from "../hooks/useCampaignRuleWrites";
import type { CampaignRule, CampaignRuleKind } from "../types/rule-types";
import EditCampaignRuleDialog from "./EditCampaignRuleDialog";

/**
 * The owner's and admins' buttons for one rule in its modal: Edit, and moving it one place either
 * way on the list a reorder orders (`rules`). Nothing for a rule not of `kind`.
 */
export default function RuleActions({
  ruleId,
  rules,
  kind,
  writes,
  onDeleted,
  onError,
  labels = ["Move up", "Move down"],
}: {
  ruleId: number;
  /** Every rule of the list a reorder orders, in its order. */
  rules: CampaignRule[];
  kind: CampaignRuleKind;
  writes: ReturnType<typeof useCampaignRuleWrites>;
  onDeleted: () => void;
  onError: (failure: unknown) => void;
  /** The two moves' names: up and down on a list, left and right on a line of pills. */
  labels?: [string, string];
}) {
  const rule = rules.find((entry) => entry.id === ruleId && entry.kind === kind);
  const place = rules.findIndex((entry) => entry.id === ruleId);
  if (!rule) return null;
  const move = (by: -1 | 1) => writes.reorder.mutate(movedIds(rules, ruleId, by), { onError });
  return (
    <>
      <EditCampaignRuleDialog rule={rule} writes={writes} onDeleted={onDeleted} />
      <Button
        variant="ghost"
        className="min-h-10"
        disabled={place <= 0 || writes.reorder.isPending}
        onClick={() => move(-1)}
      >
        {labels[0]}
      </Button>
      <Button
        variant="ghost"
        className="min-h-10"
        disabled={place >= rules.length - 1 || writes.reorder.isPending}
        onClick={() => move(1)}
      >
        {labels[1]}
      </Button>
    </>
  );
}
