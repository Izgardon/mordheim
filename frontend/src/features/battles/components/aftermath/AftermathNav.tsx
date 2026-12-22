import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ConfirmStrip } from "@/components/ui/confirm-strip";
import { cn } from "@/lib/utils";

import { AFTERMATH_TABS, type AftermathTab } from "./AftermathHeader";
import type { RobbedLoss } from "./aftermath-robbed";
import { lockPrompt } from "./lock-prompt";

/**
 * The Aftermath's Back and Next. Next on a step not yet applied asks first, then locks it in
 * (William, 29 Nov 2026: "uneditable after clicking next, maybe with confirmations"), the bar
 * itself becoming the question (William, 7 Dec 2026); on a step already applied it only moves
 * on, and after the last one goes back to the warband.
 */
export default function AftermathNav({
  tab,
  locked,
  busy,
  applying,
  upkeepGold,
  robbed,
  unrolled,
  isMobile,
  warbandPath,
  onBack,
  onGo,
  onApply,
}: {
  tab: AftermathTab;
  /** The step on show was already applied: view only. */
  locked: boolean;
  busy: boolean;
  applying: boolean;
  /** What the last step charges in upkeep, for its confirm. */
  upkeepGold: number;
  /** What Robbed takes at the Injuries step's Next, for its confirm. */
  robbed?: RobbedLoss[];
  /** The dice the step still waits on, for its confirm (`aftermath-unrolled.ts`). */
  unrolled?: string;
  isMobile: boolean;
  warbandPath: string;
  onBack: () => void;
  /** Move to the next tab (or the warband after the last) without applying anything. */
  onGo: () => void;
  /** Apply this step, then move on. */
  onApply: () => Promise<void>;
}) {
  const [asking, setAsking] = useState(false);
  const index = AFTERMATH_TABS.findIndex((entry) => entry.id === tab);
  const next = AFTERMATH_TABS[index + 1];
  const prompt = lockPrompt(tab, upkeepGold, robbed, unrolled);
  const label = applying
    ? "Applying…"
    : next
      ? `Next: ${isMobile ? next.short : next.label}`
      : locked
        ? "To warband"
        : "Finish";

  if (asking) {
    return (
      <ConfirmStrip
        className={isMobile ? undefined : "mt-2.5 border-t border-line pt-5"}
        title={prompt.title}
        description={prompt.body}
        cancelText="Not yet"
        cancelVariant="secondary"
        confirmText="Lock in"
        confirmVariant="primary"
        isConfirming={applying}
        escapeAnswers
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          void onApply();
        }}
      />
    );
  }
  return (
    <div
      className={cn("flex items-center gap-2", isMobile ? "" : "mt-2.5 border-t border-line pt-5")}
    >
      {index > 0 ? (
        <Button variant="secondary" className="min-h-12" onClick={onBack}>
          Back
        </Button>
      ) : (
        <Button asChild variant="secondary" className="min-h-12">
          <Link to={warbandPath}>{isMobile ? "Back" : "Back to warband"}</Link>
        </Button>
      )}
      <Button
        className={cn("min-h-12 text-[15px]", isMobile ? "flex-1" : "ml-auto")}
        disabled={busy}
        onClick={() => (locked ? onGo() : setAsking(true))}
      >
        {label}
        {isMobile || applying ? null : <ArrowRight aria-hidden="true" />}
      </Button>
    </div>
  );
}
