import type { ReactNode } from "react";

import { Button } from "@components/button";
import { SidePanel } from "@/components/ui/side-panel";
import { Tooltip } from "@components/tooltip";
import { useDiscardChanges } from "@/components/ui/discard-changes";
import { Pencil } from "lucide-react";

import { CatalogueDeleteConfirm } from "./CatalogueDeleteConfirm";
import { RevertButton, RevertConfirm, RuleVersionNote, canRevert } from "./CatalogueVersionActions";
import { entrySource } from "../utils/entry-status";
import type { ControllableOpen } from "../hooks/useControllableOpen";
import type { CatalogueEntryLike } from "../types/catalogue-entry";
import type { CatalogueFormState } from "../types/catalogue-form";

type CatalogueFormDialogProps = {
  form: CatalogueFormState;
  dialog: ControllableOpen;
  /** The entry being edited (Delete with `canDelete`, or Revert); none when adding. */
  editing?: CatalogueEntryLike | null;
  title: string;
  /** Beside the title (the item form's Simple / Advanced). */
  headerAside?: ReactNode;
  /** "item", "skill": the confirm reads "Delete item" (a kind that can be edited). */
  noun?: string;
  /** The caller's trigger, none (`null`), or the default one (`undefined`). */
  trigger: ReactNode | null | undefined;
  defaultTrigger: ReactNode;
  submitLabel: string;
  canDelete?: boolean;
  /** Back to the form's starting point: after Cancel, closing, or a save. */
  onReset: () => void;
  /** The kind's fields. */
  children: ReactNode;
};

/** The pencil that opens a catalogue form dialog in edit mode (an element, for DialogTrigger). */
export function editEntryTrigger(label: string) {
  return (
    <Tooltip
      trigger={
        <button
          type="button"
          aria-label={label}
          className="flex h-9 w-9 shrink-0 items-center justify-center text-muted-foreground transition-colors hover:text-head"
        >
          <Pencil className="h-5 w-5" aria-hidden="true" />
        </button>
      }
      content="Edit"
    />
  );
}

/**
 * A catalogue form in a side panel (the warband pages' Add item, New skill, ...): closing it with
 * changes unsaved (Cancel, Escape, a click outside) asks "Discard your changes?" first, in place.
 * Opened inside another surface (the store's Add item) it takes over that one.
 */
export function CatalogueFormDialog({
  form,
  dialog,
  editing,
  title,
  headerAside,
  noun = "entry",
  trigger,
  defaultTrigger,
  submitLabel,
  canDelete = false,
  onReset,
  children,
}: CatalogueFormDialogProps) {
  const discard = useDiscardChanges({
    dirty: Boolean(form.dirty),
    onClose: () => {
      dialog.setOpen(false);
      onReset();
      form.deleteConfirm?.close();
    },
  });
  const handleOpenChange = (next: boolean) => (next ? dialog.setOpen(true) : discard.close());
  const { deleteConfirm, remove, revert } = form;
  const triggerNode = trigger === undefined ? defaultTrigger : trigger;
  const offersDelete = Boolean(
    editing && canDelete && deleteConfirm && remove && entrySource(editing) !== "version"
  );
  const offersRevert = Boolean(editing && revert && canRevert(editing));
  const closeAfter = () => {
    dialog.setOpen(false);
    onReset();
  };

  const aside =
    headerAside || offersDelete || offersRevert ? (
      <div className="flex flex-wrap items-center gap-2">
        {headerAside}
        {offersRevert && revert ? <RevertButton revert={revert} disabled={form.isSaving} /> : null}
        {offersDelete && deleteConfirm ? (
          <Button
            variant="secondary"
            size="sm"
            type="button"
            onClick={deleteConfirm.open}
            disabled={form.isSaving}
          >
            {editing?.campaign_id == null ? "Remove" : "Delete"}
          </Button>
        ) : null}
      </div>
    ) : null;

  // a side panel on the web (William, 7 Dec 2026: "edit/create things can be side bar"), its
  // Discard, Delete and Revert asked in its footer, in place
  return (
    <SidePanel
      open={dialog.open}
      onOpenChange={handleOpenChange}
      trigger={triggerNode ?? undefined}
      title={title}
      // Delete and Revert sit in the header, the footer kept to Cancel and Save (William, 7 Dec
      // 2026: "revert to book and other 3rd actions should really live in the header")
      actions={aside}
      className="w-[760px]"
      footer={
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            type="button"
            onClick={() => handleOpenChange(false)}
            disabled={form.isSaving}
          >
            Cancel
          </Button>
          <Button onClick={() => void form.save(closeAfter)} disabled={form.isSaving}>
            {form.isSaving ? "Saving..." : submitLabel}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {children}
        {form.formError ? <p className="text-sm text-danger">{form.formError}</p> : null}
        {editing?.generated_effect_key && revert ? (
          <RuleVersionNote
            effectKey={editing.generated_effect_key}
            campaignId={revert.campaignId}
          />
        ) : null}
      </div>
      {discard.confirm}
      {editing && offersRevert && revert ? (
        <RevertConfirm revert={revert} entry={editing} onReverted={closeAfter} />
      ) : null}
      {editing && offersDelete && deleteConfirm && remove ? (
        <CatalogueDeleteConfirm
          confirm={deleteConfirm}
          entry={editing}
          noun={noun}
          isDeleting={form.isSaving}
          onConfirm={() =>
            void remove(() => {
              dialog.setOpen(false);
              deleteConfirm.close();
            })
          }
        />
      ) : null}
    </SidePanel>
  );
}
