import { useEffect, useState } from "react";
import type { ReactNode } from "react";

// components
import { Button } from "@components/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogKicker,
  DialogTitle,
  DialogTrigger,
} from "@components/dialog";
import { Input } from "@components/input";
import { ConfirmDialog } from "@components/confirm-dialog";
import { getErrorMessage } from "@/lib/get-error-message";
// api
import { deleteHouseRule, updateHouseRule } from "../api/rules-api";
import { takeHouseRuleWarnings } from "../utils/house-rule-warnings";
import HouseRuleCategoryField from "./HouseRuleCategoryField";

// types
import type { HouseRule, HouseRulePayload } from "../types/rule-types";

type EditHouseRuleDialogProps = {
  campaignId: number;
  rule: HouseRule;
  onUpdated: (rule: HouseRule) => void;
  onDeleted: (ruleId: number) => void;
  trigger?: ReactNode | null;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export default function EditHouseRuleDialog({
  campaignId,
  rule,
  onUpdated,
  onDeleted,
  trigger,
  open: openProp,
  onOpenChange,
}: EditHouseRuleDialogProps) {
  const [open, setOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [form, setForm] = useState<HouseRulePayload>({
    title: rule.title ?? "",
    category: rule.category,
    description: rule.description ?? "",
  });

  const resolvedOpen = openProp ?? open;
  const setResolvedOpen = (nextOpen: boolean) => {
    if (openProp === undefined) {
      setOpen(nextOpen);
    }
    onOpenChange?.(nextOpen);
  };

  useEffect(() => {
    if (resolvedOpen) {
      setForm({
        title: rule.title ?? "",
        category: rule.category,
        description: rule.description ?? "",
      });
      setFormError("");
    }
  }, [resolvedOpen, rule]);

  const handleOpenChange = (nextOpen: boolean) => {
    setResolvedOpen(nextOpen);
    if (!nextOpen) {
      setFormError("");
    }
  };

  const handleSave = async () => {
    if (Number.isNaN(campaignId)) {
      setFormError("Couldn't save the house rule.");
      return;
    }
    if (!form.title.trim()) {
      setFormError("Title is required.");
      return;
    }

    setIsSaving(true);
    setFormError("");

    try {
      const updated = await updateHouseRule(campaignId, rule.id, {
        title: form.title.trim(),
        category: form.category,
        description: form.description.trim(),
        effect_key: rule.effect_key,
      });
      onUpdated(takeHouseRuleWarnings(updated));
      setResolvedOpen(false);
    } catch (errorResponse) {
      setFormError(getErrorMessage(errorResponse, "Couldn't save the house rule."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsSaving(true);
    setFormError("");

    try {
      await deleteHouseRule(campaignId, rule.id);
      onDeleted(rule.id);
      setResolvedOpen(false);
      setIsDeleteOpen(false);
    } catch (errorResponse) {
      setFormError(getErrorMessage(errorResponse, "Couldn't delete the house rule."));
    } finally {
      setIsSaving(false);
    }
  };

  const triggerNode =
    trigger === undefined ? (
      <Button variant="secondary" size="sm">
        Edit
      </Button>
    ) : (
      trigger
    );

  return (
    <Dialog open={resolvedOpen} onOpenChange={handleOpenChange}>
      {triggerNode !== null ? <DialogTrigger asChild>{triggerNode}</DialogTrigger> : null}
      <DialogContent className="max-w-[750px]">
        <DialogHeader>
          <DialogKicker>House rules</DialogKicker>
          <DialogTitle>Edit the house rule</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-[0.12em] text-brass">
              Title
            </label>
            <Input
              value={form.title}
              onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
            />
          </div>
          <HouseRuleCategoryField
            id={`house-rule-${rule.id}-category`}
            value={form.category}
            onChange={(category) => setForm((prev) => ({ ...prev, category }))}
          />
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-[0.12em] text-brass">
              Description
            </label>
            <textarea
              className="min-h-[140px] w-full border border-strong bg-page px-3 py-2 text-sm text-ink placeholder:text-faint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              value={form.description}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, description: event.target.value }))
              }
            />
          </div>
          {formError ? (
            <p role="alert" className="text-sm text-danger">
              {formError}
            </p>
          ) : null}
        </div>
        <DialogFooter className="flex flex-wrap items-center justify-between gap-3">
          <Button
            variant="danger"
            type="button"
            onClick={() => setIsDeleteOpen(true)}
            disabled={isSaving}
          >
            Delete
          </Button>
          <Button onClick={handleSave} disabled={isSaving || !form.title.trim()}>
            {isSaving ? "Saving..." : "Save changes"}
          </Button>
        </DialogFooter>
      </DialogContent>
      <ConfirmDialog
        open={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        description={
          <span>
            Delete <span className="font-semibold text-ink">{rule.title}</span>? This action cannot
            be undone.
          </span>
        }
        confirmText={isSaving ? "Deleting..." : "Delete rule"}
        confirmDisabled={isSaving}
        isConfirming={isSaving}
        onConfirm={handleDelete}
        onCancel={() => setIsDeleteOpen(false)}
      />
    </Dialog>
  );
}
