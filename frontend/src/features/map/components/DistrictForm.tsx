import { useId, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useReportDirty } from "@/components/ui/discard-changes";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { AREA, LABEL } from "@/features/locations/components/form-styles";
import { getErrorMessage } from "@/lib/get-error-message";

import type { useMapWrites } from "../api/map-queries";
import type { DistrictRule, MapDistrict } from "../types";

type Form = { name: string; colour: string; rules: DistrictRule[] };

const formOf = (district: MapDistrict): Form => ({
  name: district.name,
  colour: district.colour,
  rules: district.rules.map((rule) => ({ ...rule })),
});

/** A form of more than 8 inputs asks before its changes are thrown away (William, 5 Nov 2026). */
export const asksToDiscard = (form: Form) => 2 + form.rules.length * 2 > 8;

/**
 * The editor's form for one district: its name, its marker's colour, and its rules as titled
 * lines; Save sends it whole, Remove takes it off the map after asking.
 */
export default function DistrictForm({
  district,
  writes,
  onRemoved,
}: {
  district: MapDistrict;
  writes: ReturnType<typeof useMapWrites>;
  onRemoved: () => void;
}) {
  const id = useId();
  const [form, setForm] = useState(() => formOf(district));
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(false);
  const changed = JSON.stringify(form) !== JSON.stringify(formOf(district));
  useReportDirty(changed && asksToDiscard(form));
  const setRule = (index: number, patch: Partial<DistrictRule>) =>
    setForm({
      ...form,
      rules: form.rules.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)),
    });
  const rules = form.rules
    .map((rule) => ({ title: rule.title.trim(), text: rule.text.trim() }))
    .filter((rule) => rule.title || rule.text);
  const save = () =>
    writes.save.mutate(
      { id: district.id, name: form.name.trim(), colour: form.colour, rules },
      {
        onSuccess: () => toast.success("Saved."),
        onError: (failure) => setError(getErrorMessage(failure, "Couldn't save the district.")),
      }
    );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-name`} className={LABEL}>
          Name
        </label>
        <Input
          id={`${id}-name`}
          maxLength={120}
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
        />
      </div>
      <div className="flex items-center gap-3">
        <label htmlFor={`${id}-colour`} className={LABEL}>
          Marker colour
        </label>
        <input
          id={`${id}-colour`}
          type="color"
          value={form.colour || "#2a1d12"}
          onChange={(event) => setForm({ ...form, colour: event.target.value })}
          className="h-9 w-12 cursor-pointer border border-strong bg-page p-0.5"
        />
        {form.colour ? (
          <Button size="sm" variant="ghost" onClick={() => setForm({ ...form, colour: "" })}>
            Clear
          </Button>
        ) : null}
      </div>
      <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
        <legend className={`${LABEL} mb-2`}>Rules</legend>
        {form.rules.map((rule, index) => (
          <div key={index} className="flex flex-col gap-2 border-l-2 border-accent-line pl-3">
            <div className="flex items-center gap-2">
              <Input
                aria-label={`Rule ${index + 1} title`}
                placeholder="Title"
                maxLength={120}
                value={rule.title}
                onChange={(event) => setRule(index, { title: event.target.value })}
              />
              <IconButton
                aria-label={`Remove rule ${index + 1}`}
                onClick={() =>
                  setForm({ ...form, rules: form.rules.filter((_, i) => i !== index) })
                }
              >
                <X aria-hidden="true" />
              </IconButton>
            </div>
            <textarea
              aria-label={`Rule ${index + 1} text`}
              className={`${AREA} min-h-[88px]`}
              maxLength={4000}
              value={rule.text}
              onChange={(event) => setRule(index, { text: event.target.value })}
            />
          </div>
        ))}
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          disabled={form.rules.length >= 12}
          onClick={() => setForm({ ...form, rules: [...form.rules, { title: "", text: "" }] })}
        >
          Add a rule line
        </Button>
      </fieldset>
      {error ? (
        <p role="alert" className="m-0 text-sm text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button disabled={writes.save.isPending || !form.name.trim()} onClick={save}>
          Save
        </Button>
        <Button variant="danger" onClick={() => setRemoving(true)}>
          Remove district
        </Button>
      </div>
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title="Remove district"
        description={
          <p className="m-0 text-ink">
            {`Remove ${district.name} from the map? Its roads go with it`}
            {district.holder ? `, and ${district.holder.name} no longer holds it.` : "."}
          </p>
        }
        confirmText="Remove"
        isConfirming={writes.remove.isPending}
        onConfirm={() =>
          writes.remove.mutate(district.id, {
            onSuccess: () => {
              setRemoving(false);
              onRemoved();
            },
          })
        }
      />
    </div>
  );
}
