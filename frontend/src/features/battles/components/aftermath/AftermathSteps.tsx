import { Link } from "react-router-dom";
import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

/** The chips' look, shared with camp's chips in the same bar. */
export const STEP_CHIP =
  "flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap border px-2 text-[13px] font-semibold";

export const StepTick = ({ className }: { className?: string }) => (
  <Check className={cn("h-[13px] w-[13px]", className)} strokeWidth={2.5} aria-label="Done" />
);

export type AftermathStepChip = {
  tab: string;
  label: string;
  /** Its Next was pressed: the server's `aftermath.applied`. */
  done: boolean;
  href: string;
};

/**
 * The Aftermath's three steps as the web's post-game bar shows them (design E): a chip each,
 * ticked once its Next was pressed.
 */
export default function AftermathSteps({ steps }: { steps: AftermathStepChip[] }) {
  return (
    <ol aria-label="Aftermath" className="m-0 flex list-none gap-1 p-0">
      {steps.map((step) => (
        <li key={step.tab}>
          <Link to={step.href} className={cn(STEP_CHIP, "border-border text-text2 hover:text-ink")}>
            {step.done ? <StepTick className="text-accent-text" /> : null}
            {step.label}
          </Link>
        </li>
      ))}
    </ol>
  );
}
