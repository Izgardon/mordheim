import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ModalSheet } from "@/components/ui/modal-sheet";
import { getErrorMessage } from "@/lib/get-error-message";

import type { useCampaignRuleWrites } from "../hooks/useCampaignRuleWrites";
import type { CampaignRule, CampaignRuleKind, CampaignRulePayload } from "../types/rule-types";
import CampaignRuleFields from "./CampaignRuleFields";

const BLANK: CampaignRulePayload = { title: "", body: "", umbrella: "" };

/**
 * A new rule of `kind` in a modal (a bottom sheet on a phone), for a page that has no room for the
 * Rules page's inline form: the map's line of pills. It goes last on its list.
 */
export default function AddCampaignRuleDialog({
  open,
  onOpenChange,
  kind,
  kicker,
  writes,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  kind: CampaignRuleKind;
  kicker: string;
  writes: ReturnType<typeof useCampaignRuleWrites>;
  onAdded: (rule: CampaignRule) => void;
}) {
  const [form, setForm] = useState<CampaignRulePayload>(BLANK);
  const [error, setError] = useState("");
  const change = (next: boolean) => {
    if (next) {
      setForm(BLANK);
      setError("");
    }
    onOpenChange(next);
  };
  const add = () =>
    writes.create.mutate(
      {
        title: form.title.trim(),
        body: form.body.trim(),
        umbrella: (form.umbrella ?? "").trim(),
        kind,
      },
      {
        onSuccess: (rule) => {
          onOpenChange(false);
          onAdded(rule);
        },
        onError: (failure) => setError(getErrorMessage(failure, "Couldn't add the rule.")),
      }
    );

  return (
    <ModalSheet
      open={open}
      onOpenChange={change}
      kicker={kicker}
      title="Add a rule"
      className="max-w-[720px]"
      footer={
        <>
          <Button variant="secondary" onClick={() => change(false)}>
            Cancel
          </Button>
          <Button onClick={add} disabled={writes.create.isPending || !form.title.trim()}>
            {writes.create.isPending ? "Saving…" : "Add rule"}
          </Button>
        </>
      }
    >
      <CampaignRuleFields value={form} onChange={setForm} />
      {error ? (
        <p role="alert" className="m-0 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </ModalSheet>
  );
}
