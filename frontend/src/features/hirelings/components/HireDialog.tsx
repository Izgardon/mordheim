import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SidePanel } from "@/components/ui/side-panel";
import { useResourceCreate } from "@/features/warbands/api/economy-queries";
import { hireWarbandHireling } from "@/features/warbands/api/warbands-hirelings";
import type { Warband, WarbandHero } from "@/features/warbands/types/warband-types";
import { toastServerWarnings } from "@/features/warbands/utils/server-warnings";
import { getErrorMessage } from "@/lib/get-error-message";
import { queryKeys } from "@/lib/query-keys";
import { useRequestKey } from "@/lib/request-key";

import { feeOf, feeSettle, formatFee, upkeepWords } from "../fees";
import type { HirelingCatalogueConfig } from "../hireling-catalogue-kinds";
import type { HirelingProfile } from "../types/hireling-catalogue-types";
import FeePayment from "./fees/FeePayment";
import FeeSettled from "./fees/FeeSettled";
import HireTerms from "./fees/HireTerms";
import { paymentGold, paymentLines, paymentOf, type Payment } from "./fees/fee-payment";

type HireDialogProps = {
  config: HirelingCatalogueConfig;
  campaignId: number;
  warband: Pick<Warband, "id" | "name" | "resources" | "hero_count" | "max_heroes">;
  /** The warband's heroes, for letting one go when he takes a hero's place. */
  heroes: WarbandHero[];
  /** The entry being hired; null when closed. */
  entry: HirelingProfile | null;
  /** Why the warband can't usually hire him (the server's who-can): a warning, never a block. */
  warning?: string;
  onClose: () => void;
  /** After the hire: the new hireling's id (his card opens in Edit). */
  onHired?: (unitId: number) => void;
};

/**
 * Hire from the reference (`hirelings/hire/`): the server copies the entry onto your warband
 * (profile, kit, both fees, a dramatis persona's terms) and charges what you pay. Every part of the
 * fee is prefilled and editable (the fees step): the gold, with Roll for dice, and each resource
 * line from one of your resources. A fee in his rules shows them; one who takes a hero's place
 * offers to let a hero go at the cap. What no gold settles (the server's `settle`) gets a Paid
 * button, which records what the fee asked on the hire's ledger row and charges nothing. A name is
 * optional; the sheet reloads with him on it.
 */
export default function HireDialog(props: HireDialogProps) {
  const { config, campaignId, warband, entry, onClose } = props;
  const queryClient = useQueryClient();
  const addCounter = useResourceCreate(warband.id);
  const [name, setName] = useState("");
  const [payment, setPayment] = useState<Payment>(() => paymentOf(entry?.hire_fee));
  const [dismissHeroId, setDismissHeroId] = useState<number | null>(null);
  const [feePaid, setFeePaid] = useState(false);
  const [saving, setSaving] = useState(false);
  const requestKey = useRequestKey();
  const counters = warband.resources ?? [];
  const settle = feeSettle(entry?.hire_fee); // the server's words for what no gold settles
  useEffect(() => {
    setPayment(paymentOf(entry?.hire_fee));
    setDismissHeroId(null);
    setFeePaid(false);
  }, [entry]);

  const hire = async () => {
    if (!entry) return;
    setSaving(true);
    try {
      const body = {
        source: config.source,
        id: entry.id,
        ...(name.trim() ? { name: name.trim() } : {}),
        price: paymentGold(payment),
        dice_roll: payment.roll,
        resources: paymentLines(payment, counters),
        dismiss_hero_id: dismissHeroId,
        ...(settle && feePaid ? { fee_paid: true } : {}),
      };
      const answer = await hireWarbandHireling(warband.id, body, requestKey.keyFor(body));
      requestKey.done();
      toastServerWarnings(answer.warnings);
      toast.success(`${answer.name?.trim() || entry.name} joins ${warband.name}.`);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.campaign.warbandSheet(campaignId, warband.id),
      });
      setName("");
      setFeePaid(false);
      onClose();
      props.onHired?.(answer.id);
    } catch (error) {
      toast.error("Couldn't hire.", { description: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SidePanel
      open={entry !== null}
      onOpenChange={(open) => (open ? null : onClose())}
      kicker={`Hire for ${warband.name}`}
      title={entry?.name ?? config.labels.singular}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" className="min-h-12" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button className="min-h-12" onClick={() => void hire()} disabled={saving}>
            {saving ? "Hiring…" : `Hire for ${paymentGold(payment)} gc`}
          </Button>
        </div>
      }
    >
      {entry ? (
        <div className="flex flex-col gap-3">
          {props.warning ? (
            <p className="m-0 text-sm font-semibold text-danger">{props.warning}</p>
          ) : null}
          <p className="m-0 text-sm text-text2">
            Hire fee {formatFee(entry.hire_fee)}, {upkeepWords(entry.upkeep_fee)}.
          </p>
          <HireTerms
            kind={config.kind}
            campaignId={campaignId}
            entryId={entry.id}
            fee={entry.hire_fee}
            heroPlace={entry.hero_place}
            heroes={props.heroes}
            heroCount={warband.hero_count ?? props.heroes.length}
            maxHeroes={warband.max_heroes ?? null}
            dismissHeroId={dismissHeroId}
            onDismissHero={setDismissHeroId}
          />
          {feeOf(entry.hire_fee).kind === "none" ? null : (
            <FeePayment
              fee={entry.hire_fee}
              payment={payment}
              onChange={setPayment}
              counters={counters}
              onAddCounter={(resource) => addCounter.mutateAsync(resource).catch(() => undefined)}
              idPrefix="hire"
            />
          )}
          {settle ? <FeeSettled settle={settle} paid={feePaid} onChange={setFeePaid} /> : null}
          {/* labelled as the Gold above it; his own name stands until one is typed */}
          <label className="flex flex-col gap-1 text-[11px] font-bold uppercase tracking-[0.12em] text-brass">
            Name
            <Input
              value={name}
              maxLength={120}
              placeholder={entry.name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
        </div>
      ) : null}
    </SidePanel>
  );
}
