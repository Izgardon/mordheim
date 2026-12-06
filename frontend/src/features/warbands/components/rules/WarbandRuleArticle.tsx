import type { ReactNode } from "react";

import { ENTRY_BODY, ENTRY_TITLE } from "@/components/ui/entry-text";
import { cn } from "@/lib/utils";

import type { WarbandRule } from "../../types/warband-types";

const scrollTo = (node: HTMLElement | null) => node?.scrollIntoView?.({ block: "nearest" });

/**
 * One warband rule as the rules modal reads it: its title (and the editors' button across from it)
 * over its description. The rule a pill opened at is picked out and scrolled to. The battle Rules
 * sheet's Warband rules show the same.
 */
export default function WarbandRuleArticle({
  rule,
  opened = false,
  action,
}: {
  rule: Pick<WarbandRule, "title" | "description">;
  opened?: boolean;
  action?: ReactNode;
}) {
  return (
    <article
      ref={opened ? scrollTo : undefined}
      aria-label={rule.title}
      data-opened={opened || undefined}
      // a fading brass rule between rules, as a printed book parts them
      className={cn(
        "flex flex-col gap-1.5 bg-[linear-gradient(90deg,rgba(184,138,78,0.35),transparent)] bg-[length:70%_1px] bg-left-top bg-no-repeat px-3 py-3.5 first:bg-none",
        opened && "bg-accent-soft"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className={cn("m-0 text-[17px]", ENTRY_TITLE)}>{rule.title}</h3>
        {action}
      </div>
      {rule.description ? (
        <p className={cn("m-0 whitespace-pre-line text-base", ENTRY_BODY)}>{rule.description}</p>
      ) : null}
    </article>
  );
}
