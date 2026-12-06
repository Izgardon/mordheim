import { Link } from "react-router-dom";
import { Check } from "lucide-react";

import type { AftermathStep } from "@/features/battles/types/battle-types";
import { cn } from "@/lib/utils";

/** The chips' look, shared with camp's chips in the same bar. */
export const STEP_CHIP =
  "flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap border px-2 text-[13px] font-semibold";

export const StepTick = ({ className }: { className?: string }) => (
  <Check className={cn("h-[13px] w-[13px]", className)} strokeWidth={2.5} aria-label="Done" />
);

export type AftermathStepChip = {
  tab: AftermathStep;
  label: string;
  /** Its Next was pressed: the server's `aftermath.applied`. */
  done: boolean;
  /** Not open yet: the step before it isn't done (greyed, and goes nowhere). */
  locked: boolean;
  href: string;
};

const look = (step: AftermathStepChip, current: boolean) =>
  cn(
    STEP_CHIP,
    step.locked
      ? "cursor-not-allowed border-line text-faint opacity-50"
      : current
        ? "border-brass-dim bg-fill-tab-on text-head shadow-[inset_0_1px_0_rgba(227,196,141,0.25)]"
        : "border-border text-text2 hover:text-ink",
    // the post battle's own steps are tabs: carved, as every tab is
    "font-display tracking-[0.04em]"
  );

/**
 * The Aftermath's three steps as chips (design E), ticked once its Next was pressed: links into
 * the Aftermath on the warband page's bar, and the Aftermath's own tabs on the web (`onPick`), so
 * both read alike. A step not open yet is greyed and goes nowhere (William, 29 Nov 2026).
 */
export default function AftermathSteps({
  steps,
  current,
  onPick,
}: {
  steps: AftermathStepChip[];
  /** The step on show (the Aftermath's tabs). */
  current?: AftermathStep;
  /** Render tabs that pick a step instead of links. */
  onPick?: (tab: AftermathStep) => void;
}) {
  return (
    <ol
      aria-label="Post battle"
      role={onPick ? "tablist" : undefined}
      className="m-0 flex list-none gap-1 p-0"
    >
      {steps.map((step) => {
        const on = step.tab === current;
        const body = (
          <>
            {step.done ? <StepTick className="text-accent-text" /> : null}
            {step.label}
          </>
        );
        return (
          <li key={step.tab} role={onPick ? "presentation" : undefined}>
            {onPick ? (
              <button
                type="button"
                role="tab"
                aria-selected={on}
                aria-disabled={step.locked || undefined}
                onClick={() => (step.locked ? undefined : onPick(step.tab))}
                className={look(step, on)}
              >
                {body}
              </button>
            ) : step.locked ? (
              <span aria-disabled="true" className={look(step, false)}>
                {body}
              </span>
            ) : (
              <Link to={step.href} className={look(step, false)}>
                {body}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}
