import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ModalSheet } from "@/components/ui/modal-sheet";
import { updateWarband } from "@/features/warbands/api/warbands-core";
import type { Warband, WarbandUpdatePayload } from "@/features/warbands/types/warband-types";
import { getErrorMessage } from "@/lib/get-error-message";

import { warbandColourOf } from "../colours";
import { heraldryOf } from "../heraldry";

import { HeraldryEditor, type HeraldryDraft } from "./HeraldryEditor";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  warband: Warband;
  onSaved: (patch: Partial<Warband>) => void;
};

/** The editor's starting draft: the banner it flies, or a swallowtail with a skull to raise. */
export function draftOf(warband: Warband): HeraldryDraft {
  const raised = heraldryOf(warband);
  return {
    banner: raised?.shape ?? "swallowtail",
    sigil: raised ? (raised.sigil ?? "") : warband.sigil || "skull",
    sigil_color: warband.sigil_color ?? "",
    dice_color: warbandColourOf(warband.dice_color),
  };
}

/** The draft's fields that differ from the warband's (all of them for a banner not yet raised). */
function changesOf(warband: Warband, draft: HeraldryDraft): Partial<HeraldryDraft> {
  const was = draftOf(warband);
  const raised = Boolean(heraldryOf(warband));
  return Object.fromEntries(
    Object.entries(draft).filter(
      ([key, value]) => !raised || was[key as keyof HeraldryDraft] !== value
    )
  );
}

/**
 * Raising or changing a warband's banner (William, 6 Dec 2026): the editor in a modal on the web
 * and a bottom sheet on a phone, sent as one save; Take down lowers a raised banner again.
 * Mounted while open, so each opening starts from the banner as it flies.
 */
export function HeraldryDialog({ open, onOpenChange, warband, onSaved }: Props) {
  const raised = Boolean(heraldryOf(warband));
  const [draft, setDraft] = useState(() => draftOf(warband));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const send = async (payload: Partial<WarbandUpdatePayload>) => {
    if (!Object.keys(payload).length) return onOpenChange(false);
    setSaving(true);
    setError("");
    try {
      const updated = await updateWarband(warband.id, payload);
      const { banner, sigil, sigil_color, dice_color } = updated;
      onSaved({ banner, sigil, sigil_color, dice_color });
      onOpenChange(false);
    } catch (failure) {
      setError(getErrorMessage(failure, "Couldn't save the banner."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      open={open}
      onOpenChange={onOpenChange}
      kicker={warband.name}
      title={raised ? "Your banner" : "Raise your banner"}
      className="max-w-[720px]"
      closeButton
      footer={
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          {error ? (
            <p role="alert" className="m-0 mr-auto text-sm text-danger">
              {error}
            </p>
          ) : null}
          {raised ? (
            <Button
              variant="ghost"
              className="mr-auto min-h-12"
              disabled={saving}
              onClick={() => void send({ banner: "" })}
            >
              Take down
            </Button>
          ) : null}
          <Button variant="secondary" className="min-h-12" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            className="min-h-12"
            disabled={saving}
            onClick={() => void send(changesOf(warband, draft))}
          >
            {saving ? "Saving…" : raised ? "Save" : "Raise banner"}
          </Button>
        </div>
      }
    >
      <HeraldryEditor draft={draft} onChange={(change) => setDraft({ ...draft, ...change })} />
    </ModalSheet>
  );
}
