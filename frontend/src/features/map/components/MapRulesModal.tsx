import type { ReactNode } from "react";

import { RULE_TITLE } from "@/components/ui/entry-text";
import { ModalSheet } from "@/components/ui/modal-sheet";
import type { RuleRow } from "@/features/rules/campaign-rule-rows";
import { RuleRowBody } from "@/features/rules/components/CampaignRowBodies";
import { cn } from "@/lib/utils";

const scrollTo = (node: HTMLElement | null) => node?.scrollIntoView?.({ block: "nearest" });

/**
 * The map's rules in one modal (a bottom sheet on a phone), as the warband rules' modal (William,
 * 4 Dec 2026: "opens with the selected one highlighted but it shows them all there"): every row in
 * order under its name, an umbrella's rules under it, the row its pill opened picked out and
 * scrolled to.
 */
export default function MapRulesModal({
  rows,
  openKey,
  onClose,
  actions,
}: {
  rows: RuleRow[];
  /** The row its pill opened at; null keeps the modal closed. */
  openKey: string | null;
  onClose: () => void;
  /** The owner's and admins' buttons for one rule: edit, and moving it. */
  actions?: (ruleId: number) => ReactNode;
}) {
  return (
    <ModalSheet
      open={openKey !== null}
      onOpenChange={(open) => !open && onClose()}
      kicker="Campaign map"
      title="Map rules"
      className="max-w-[720px]"
      closeButton
    >
      <div className="flex flex-col">
        {rows.map((row) => {
          const opened = row.key === openKey;
          return (
            <article
              key={row.key}
              ref={opened ? scrollTo : undefined}
              aria-label={row.name}
              data-opened={opened || undefined}
              className={cn(
                "flex flex-col gap-1 border-t border-line px-3 py-3 first:border-t-0",
                opened && "bg-accent-soft"
              )}
            >
              <h3 className={cn("m-0", RULE_TITLE)}>{row.name}</h3>
              <RuleRowBody row={row} actions={actions} />
            </article>
          );
        })}
      </div>
    </ModalSheet>
  );
}
