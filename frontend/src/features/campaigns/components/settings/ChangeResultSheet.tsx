import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ModalSheet } from "@/components/ui/modal-sheet";
import type { ResultChoices } from "@/features/battles/api/battles-api";
import { battleNumberLabel } from "@/features/battles/utils/battle-number";
import { cn } from "@/lib/utils";

import { useChangeResult } from "../../hooks/settings/useChangeResult";
import { FormError } from "./settings-ui";
import { SettingsRowsLoading } from "./SettingsSkeleton";

/** "Monks won", "Monks and Owls won" or "No winner": the battle's result as the server has it. */
export function resultNow(choices: ResultChoices) {
  const winners = choices.warbands.filter((warband) => warband.result === "won");
  if (!winners.length) return "No winner";
  const names = winners.map((warband) => warband.name);
  const listed =
    names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
  return `${listed} won`;
}

const sameSet = (a: number[], b: number[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/**
 * Change an ended battle's result (Settings → Battles, the campaign's owner and admins): its
 * result now, then the warbands to pick as winners, as the battle's own result entry offers; none
 * picked is no winner. A modal on the web, a bottom sheet on a phone.
 */
export function ChangeResultSheet({
  campaignId,
  battleId,
  onClose,
}: {
  campaignId: number;
  battleId: number | null;
  onClose: () => void;
}) {
  // what was picked, else the result now: cleared on closing, so the dialog opens on the result
  const [picked, setPicked] = useState<number[] | null>(null);
  const done = () => {
    setPicked(null);
    onClose();
  };
  const result = useChangeResult(campaignId, battleId, done);
  const close = () => {
    result.reset();
    done();
  };
  const { choices } = result;
  const current = (choices?.warbands ?? [])
    .filter((warband) => warband.result === "won")
    .map((warband) => warband.id);
  const winners = picked ?? current;
  const toggle = (id: number) =>
    setPicked(winners.includes(id) ? winners.filter((other) => other !== id) : [...winners, id]);
  const unchanged = sameSet(winners, current);
  const kicker = choices
    ? [battleNumberLabel(choices.battle.number), choices.battle.scenario]
        .filter(Boolean)
        .join(" · ")
    : "";

  return (
    <ModalSheet
      open={battleId !== null}
      onOpenChange={(open) => !open && close()}
      kicker={kicker || "Battle"}
      title="Change the result"
      className="max-w-[480px]"
      footer={
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <Button variant="secondary" className="min-h-12" onClick={close}>
            Back
          </Button>
          <Button
            className="min-h-12"
            disabled={!choices || unchanged || result.isSaving}
            onClick={() => result.change(winners)}
          >
            {result.isSaving ? "Saving…" : winners.length ? "Change result" : "Change to no winner"}
          </Button>
        </div>
      }
    >
      <FormError message={result.loadError} />
      {result.isLoading ? <SettingsRowsLoading label="Loading the battle" rows={2} /> : null}
      {choices ? (
        <>
          <p className="m-0 text-sm text-text2">
            Now: <span className="font-bold text-ink">{resultNow(choices)}</span>. Pick the warbands
            that won; none picked is no winner.
          </p>
          <div className="flex flex-col gap-1.5">
            {choices.warbands.map((warband) => {
              const on = winners.includes(warband.id);
              return (
                <button
                  key={warband.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(warband.id)}
                  className={cn(
                    "flex min-h-12 items-center justify-between gap-3 border px-3.5 text-left",
                    on ? "border-accent-line bg-accent-soft" : "border-border bg-surface"
                  )}
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="text-[15px] font-bold text-ink">{warband.name}</span>
                    <span className="text-xs text-muted-foreground">{warband.player}</span>
                  </span>
                  <span className="text-xs font-bold text-muted-foreground">
                    {on ? "Won" : winners.length ? "Lost" : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      ) : null}
      <FormError message={result.error} />
    </ModalSheet>
  );
}
