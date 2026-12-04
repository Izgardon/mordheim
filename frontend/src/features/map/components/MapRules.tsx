import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { toast } from "sonner";

import { Chip } from "@/components/ui/chip";
import { IconButton } from "@/components/ui/icon-button";
import { ruleRowKey, ruleRows } from "@/features/rules/campaign-rule-rows";
import AddCampaignRuleDialog from "@/features/rules/components/AddCampaignRuleDialog";
import CampaignRulesModal from "@/features/rules/components/CampaignRulesModal";
import RuleActions from "@/features/rules/components/RuleActions";
import { useCampaignRuleWrites } from "@/features/rules/hooks/useCampaignRuleWrites";
import type { CampaignRule } from "@/features/rules/types/rule-types";
import { useFittingChips } from "@/features/warbands/components/rules/fitting-chips";
import { getErrorMessage } from "@/lib/get-error-message";
import { cn } from "@/lib/utils";

import { useMapRuleStore } from "../api/map-queries";

const KICKER = "Map rules";

/**
 * The map's own rules above it (William, 3 Dec 2026: "the generic rules as pills above the map"):
 * one line of pills in order, a rule's umbrella one pill, each opening its own modal. As the
 * warband rules' line, only the pills that fit whole show, with an arrow showing the rest (no
 * sideways scroll). Its owner and admins (`manage_campaign_rules`) edit and move a rule from its
 * modal, and add one while the map is being edited. Left out when there are none to show.
 */
export default function MapRules({
  campaignId,
  rules,
  canManage,
  editing,
}: {
  campaignId: number;
  rules: CampaignRule[];
  canManage: boolean;
  /** Edit map is on: Add rule shows. */
  editing: boolean;
}) {
  const writes = useCampaignRuleWrites(campaignId, useMapRuleStore(campaignId));
  const rows = ruleRows(rules, "map");
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [adding, setAdding] = useState(false);
  const { line, count } = useFittingChips<HTMLDivElement>(rows.length, [rows.length, rules]);
  const overflows = count < rows.length;
  const addable = canManage && editing;
  const open = rows.find((row) => row.key === openKey) ?? null;
  if (!rows.length && !addable) return null;

  return (
    <section aria-label={KICKER} className="flex items-start gap-2">
      <div
        ref={line}
        className={cn(
          "flex min-w-0 flex-1 gap-2 [contain:inline-size]",
          expanded ? "flex-wrap" : "overflow-hidden"
        )}
      >
        {rows.map((row, index) => (
          <Chip
            key={row.key}
            className="max-w-full shrink-0"
            // one past the line stays laid out, to be measured, but is neither seen nor reached
            style={!expanded && index >= count ? { visibility: "hidden" } : undefined}
            onClick={() => setOpenKey(row.key)}
          >
            <span className="truncate">{row.name}</span>
          </Chip>
        ))}
      </div>
      {overflows || expanded ? (
        <IconButton
          aria-label={expanded ? "Show fewer map rules" : "Show every map rule"}
          aria-expanded={expanded}
          look="plain"
          className="h-[34px] w-8 shrink-0"
          onClick={() => setExpanded(!expanded)}
        >
          <ChevronDown
            aria-hidden="true"
            className={expanded ? "rotate-180 transition-transform" : "transition-transform"}
          />
        </IconButton>
      ) : null}
      {addable ? (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="min-h-[34px] shrink-0 border border-dashed border-strong px-2.5 text-xs font-bold text-accent-text"
        >
          Add rule
        </button>
      ) : null}
      <CampaignRulesModal
        row={open}
        kicker={KICKER}
        onClose={() => setOpenKey(null)}
        actions={
          canManage
            ? (ruleId) => (
                <RuleActions
                  ruleId={ruleId}
                  rules={rules}
                  kind="map"
                  writes={writes}
                  onDeleted={() => setOpenKey(null)}
                  onError={(failure) =>
                    toast.error("Couldn't move the rule.", {
                      description: getErrorMessage(failure),
                    })
                  }
                  labels={["Move left", "Move right"]}
                />
              )
            : undefined
        }
      />
      {addable ? (
        <AddCampaignRuleDialog
          open={adding}
          onOpenChange={setAdding}
          kind="map"
          kicker={KICKER}
          writes={writes}
          onAdded={(rule) => setOpenKey(ruleRowKey(rule))}
        />
      ) : null}
    </section>
  );
}
