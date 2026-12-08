import { useState } from "react";

import { Button } from "@components/button";
import { ConfirmDialog } from "@components/confirm-dialog";
import { SidePanel } from "@/components/ui/side-panel";
import { useDirtySince, useDiscardChanges } from "@/components/ui/discard-changes";
import { getErrorMessage } from "@/lib/get-error-message";

import type { useCampaignRuleWrites } from "../hooks/useCampaignRuleWrites";
import type { CampaignRule, CampaignRuleKind, CampaignRulePayload } from "../types/rule-types";
import CampaignRuleFields from "./CampaignRuleFields";
import RuleEditButton from "./RuleEditButton";
import RuleTableField from "./RuleTableField";

const KICKERS: Record<CampaignRuleKind, string> = {
  campaign: "Campaign rules",
  battle: "Battle rules",
  encampment: "Encampment rules",
  map: "Map rules",
};

/** Edit a campaign rule's title and body, or delete it (after a confirm). */
export default function EditCampaignRuleDialog({
  rule,
  writes,
  onDeleted,
}: {
  rule: CampaignRule;
  writes: ReturnType<typeof useCampaignRuleWrites>;
  onDeleted: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const blank = () => ({
    title: rule.title,
    body: rule.body,
    umbrella: rule.umbrella,
    chart: rule.chart,
  });
  const [form, setForm] = useState<CampaignRulePayload>(blank);
  const [error, setError] = useState("");
  const busy = writes.update.isPending || writes.remove.isPending;
  // with a table the form runs well past eight inputs, so closing it dirty asks first (5 Nov 2026)
  const { dirty, markClean } = useDirtySince(form);
  const discard = useDiscardChanges({ dirty, onClose: () => setOpen(false) });

  const openChange = (next: boolean) => {
    if (!next) return discard.close();
    setForm(blank());
    markClean();
    setError("");
    setOpen(true);
  };
  const save = () =>
    writes.update.mutate(
      {
        id: rule.id,
        title: form.title.trim(),
        body: form.body.trim(),
        umbrella: (form.umbrella ?? "").trim(),
        chart: form.chart ?? null,
      },
      {
        onSuccess: () => {
          markClean();
          setOpen(false);
        },
        onError: (failure) => setError(getErrorMessage(failure, "Couldn't save the rule.")),
      }
    );
  const remove = () =>
    writes.remove.mutate(rule.id, {
      onSuccess: () => {
        setDeleting(false);
        setOpen(false);
        onDeleted();
      },
      onError: (failure) => setError(getErrorMessage(failure, "Couldn't delete the rule.")),
    });

  return (
    <SidePanel
      open={open}
      onOpenChange={openChange}
      trigger={<RuleEditButton title={rule.title} />}
      kicker={KICKERS[rule.kind]}
      title="Edit the rule"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="danger" onClick={() => setDeleting(true)} disabled={busy}>
            Delete
          </Button>
          <Button onClick={save} disabled={busy || !form.title.trim()}>
            {writes.update.isPending ? "Saving…" : "Save changes"}
          </Button>
        </div>
      }
    >
      <CampaignRuleFields value={form} onChange={setForm} />
      {/* the map shows no table, and the server refuses one for a map rule */}
      {rule.kind === "map" ? null : (
        <RuleTableField value={form.chart} onChange={(chart) => setForm({ ...form, chart })} />
      )}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      {discard.confirm}
      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        description={
          <span>
            Delete <span className="font-semibold text-ink">{rule.title}</span>? This can&apos;t be
            undone.
          </span>
        }
        confirmText={writes.remove.isPending ? "Deleting…" : "Delete rule"}
        confirmDisabled={busy}
        isConfirming={writes.remove.isPending}
        onConfirm={remove}
        onCancel={() => setDeleting(false)}
      />
    </SidePanel>
  );
}
