import { useState } from "react";
import { ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { IconButton } from "@/components/ui/icon-button";
import { TAP_AREA } from "@/components/ui/tap-area";
import { cn } from "@/lib/utils";

import type { WarbandRule } from "../../types/warband-types";
import { SECTION_TITLE } from "../page/warband-layout";
import AddRuleDialog from "./AddRuleDialog";
import { useFittingChips } from "./fitting-chips";
import WarbandRulesDialog, { type RulesOpening } from "./WarbandRulesDialog";

/**
 * The warband's own rules on its sheet, laid out as Resources is (William, 22 Nov 2026): the
 * section's title with Add rule across from it, then one line of the rules' pills, an arrow
 * showing the rest when they don't all fit (William, 24 Nov 2026: no sideways scroll, "it has the
 * dropdown"), and only the pills that fit whole shown beside it (2 Dec 2026). The line never
 * widens what holds it: its pills are measured out of its size. A
 * pill opens the modal at its rule; Add rule opens a form of its own (AddRuleDialog). Left out for
 * a viewer when there are none.
 */
export default function WarbandRules({
  campaignId,
  warbandId,
  warbandName,
  rules,
  canEdit,
}: {
  /** The warband's campaign: its editors can add the template's missing rules. */
  campaignId?: number;
  /** None: a warband template's rules (Reference → Warbands), read only. */
  warbandId?: number;
  warbandName: string;
  rules: WarbandRule[];
  canEdit: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [adding, setAdding] = useState(false);
  const editable = canEdit && warbandId !== undefined;
  const [opening, setOpening] = useState<RulesOpening>({});
  const { line, count } = useFittingChips<HTMLDivElement>(rules.length, [rules]);
  const overflows = count < rules.length;
  const show = (next: RulesOpening) => {
    setOpening(next);
    setOpen(true);
  };

  if (!rules.length && !editable) return null;

  return (
    <section aria-label="Warband rules" className="flex flex-col gap-2 border-b border-line pb-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className={SECTION_TITLE}>Warband rules</h2>
        {editable ? (
          <Button
            variant="dashed"
            size="fit"
            onClick={() => setAdding(true)}
            className={cn("min-h-8 px-2.5 text-xs", TAP_AREA)}
          >
            Add rule
          </Button>
        ) : null}
      </div>
      {rules.length ? (
        <div className="flex items-start gap-2">
          <div
            ref={line}
            className={cn(
              "flex min-w-0 flex-1 gap-2 [contain:inline-size]",
              expanded ? "flex-wrap" : "overflow-hidden"
            )}
          >
            {rules.map((rule, index) => (
              <Chip
                key={rule.id}
                className="max-w-full shrink-0"
                // one past the line stays laid out, to be measured, but is neither seen nor reached
                style={!expanded && index >= count ? { visibility: "hidden" } : undefined}
                onClick={() => show({ ruleId: rule.id })}
              >
                <span className="truncate">{rule.title}</span>
              </Chip>
            ))}
          </div>
          {overflows || expanded ? (
            <IconButton
              aria-label={expanded ? "Show fewer rules" : "Show every rule"}
              aria-expanded={expanded}
              look="plain"
              className="h-8 w-8 shrink-0"
              onClick={() => setExpanded(!expanded)}
            >
              <ChevronDown
                aria-hidden="true"
                className={expanded ? "rotate-180 transition-transform" : "transition-transform"}
              />
            </IconButton>
          ) : null}
        </div>
      ) : null}
      <WarbandRulesDialog
        open={open}
        onOpenChange={setOpen}
        opening={opening}
        campaignId={campaignId}
        warbandId={warbandId}
        warbandName={warbandName}
        rules={rules}
        canEdit={editable}
      />
      {editable && warbandId !== undefined ? (
        <AddRuleDialog
          open={adding}
          onOpenChange={setAdding}
          campaignId={campaignId}
          warbandId={warbandId}
          warbandName={warbandName}
        />
      ) : null}
    </section>
  );
}
