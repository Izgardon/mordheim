import type { ReactNode } from "react";
import { Check, Dices } from "lucide-react";

import { Button } from "@/components/ui/button";
import DiceEntry from "@/components/ui/dice-entry";
import { cn } from "@/lib/utils";

import { pactLines } from "./blood-pacts";
import BloodPactRows from "./BloodPactRows";
import { dueText, upkeepCharged, upkeepLines } from "./camp-state";
import type { CampRow, OpenCamp } from "./camp-types";
import { campDone } from "./PostgameBar";
import UpkeepRows from "./UpkeepRows";

type RowProps = {
  id: CampRow;
  title: string;
  sub: string;
  action?: string;
  primary?: boolean;
  done?: boolean;
  onAction?: () => void;
  /** Drawn in the action's place: the veterans' roll, with its boxes. */
  roll?: ReactNode;
  focused: boolean;
  isMobile: boolean;
  children?: ReactNode;
};

function Row(props: RowProps) {
  return (
    <li
      id={`camp-row-${props.id}`}
      className={cn(
        "flex flex-col border-t border-line",
        props.focused && "bg-accent-soft shadow-[inset_2px_0_0_var(--color-accent)]"
      )}
    >
      <div
        className={cn(
          "flex items-center justify-between gap-2.5",
          props.isMobile ? "min-h-[52px] py-1 pl-2.5 pr-1.5" : "py-[11px] pl-1.5 pr-1"
        )}
      >
        <div className="flex min-w-0 flex-col">
          <span className="flex items-center gap-1.5 font-bold text-ink">
            {props.title}
            {props.done ? (
              <Check className="h-[13px] w-[13px] text-good" strokeWidth={2.5} aria-label="Done" />
            ) : null}
          </span>
          <span className="text-xs text-muted-foreground">{props.sub}</span>
        </div>
        {props.roll ??
          (props.action ? (
            <Button
              size="sm"
              variant={props.primary ? "primary" : "secondary"}
              className={cn("shrink-0", props.isMobile ? "h-10" : "h-9")}
              onClick={props.onAction}
            >
              {props.action}
            </Button>
          ) : null)}
      </div>
      {props.children}
    </li>
  );
}

/**
 * Camp's rows (design E), top to bottom: Sell, Veterans (2D6 for the XP pool, rolled or typed in,
 * then Recruit), Hired swords (Hire), Upkeep (Pay all, and Pay or Let go per hired sword), Blood
 * pacts while the campaign has them on, and Buy items.
 */
export default function CampRows({
  camp,
  onSell,
  onRecruit,
}: {
  camp: OpenCamp;
  onSell: () => void;
  onRecruit: () => void;
}) {
  const record = camp.draft.camp ?? {};
  const done = campDone(camp);
  const vet = record.veterans;
  const pool = vet ? vet.dice[0] + vet.dice[1] - vet.spent : 0;
  const lines = upkeepLines(camp);
  const pacts = camp.campaign?.enable_blood_pacts ? pactLines(camp) : [];
  const lastSale = record.sold?.[record.sold.length - 1];
  const maxHired = camp.campaign?.max_hired_swords;
  const withCamp = (next: typeof record) => camp.save({ ...camp.draft, camp: next });
  const setPaid = (keys: string[]) => {
    const entries = { ...camp.draft.upkeep.entries };
    for (const key of keys) entries[key] = { ...entries[key], paid: true };
    void camp.save({ ...camp.draft, upkeep: { ...camp.draft.upkeep, entries } });
  };
  const row = (id: CampRow) => ({ id, focused: camp.focus === id, isMobile: camp.isMobile });

  return (
    <ul className="m-0 flex list-none flex-col p-0">
      <Row
        {...row("sell")}
        title="Sell"
        sub={
          lastSale
            ? `Sold ${lastSale.quantity} ${lastSale.name} for ${lastSale.gold} gc`
            : "Sell resource"
        }
        action="Sell"
        done={done.sell}
        onAction={onSell}
      />
      <Row
        {...row("recruit")}
        title="Veterans"
        sub={vet ? `${pool} XP available` : "Roll for available XP"}
        action="Recruit"
        primary={Boolean(vet) && !done.recruit}
        done={done.recruit}
        onAction={onRecruit}
        roll={
          vet ? undefined : (
            <DiceEntry
              dice="2D6"
              size={camp.isMobile ? "md" : "sm"}
              className="shrink-0 flex-nowrap"
              onFaces={(dice) => void withCamp({ ...record, veterans: { dice, spent: 0 } })}
              button={(roll) => (
                <Button
                  size="sm"
                  variant="secondary"
                  className={camp.isMobile ? "h-10" : "h-9"}
                  onClick={roll}
                >
                  <Dices aria-hidden="true" />
                  2D6
                </Button>
              )}
            />
          )
        }
      />
      <Row
        {...row("hire")}
        title="Hired swords"
        sub={`${camp.hirelings.length}${maxHired ? ` of ${maxHired}` : ""}`}
        action="Hire"
        onAction={camp.onHire}
      />
      <Row
        {...row("upkeep")}
        title="Upkeep"
        sub={
          !lines.length
            ? "No hired swords to pay"
            : camp.done
              ? `Paid ${upkeepCharged(camp)} gc`
              : lines.some((line) => line.status === "due")
                ? `${dueText(lines)} due, charged when Explore is done`
                : "Settled"
        }
        action={!camp.done && lines.some((line) => line.status === "due") ? "Pay all" : undefined}
        done={done.upkeep}
        onAction={() =>
          setPaid(lines.filter((line) => line.status === "due").map((line) => line.key))
        }
      >
        {camp.done ? null : <UpkeepRows camp={camp} lines={lines} />}
      </Row>
      {camp.campaign?.enable_blood_pacts ? (
        <Row
          {...row("pacts")}
          title="Blood pacts"
          sub={pacts.length ? `2D6 each, a 12 forms a pact` : "No hired sword can form one"}
        >
          <BloodPactRows camp={camp} lines={pacts} />
        </Row>
      ) : null}
      <Row
        {...row("buy")}
        title="Buy items"
        done={done.buy}
        sub={`${camp.done ? camp.gold : camp.gold - upkeepCharged(camp)} gc to spend`}
        action="Store"
        onAction={camp.onStore}
      />
    </ul>
  );
}
