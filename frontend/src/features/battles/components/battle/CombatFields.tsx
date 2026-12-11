import type { ComponentProps, ReactNode } from "react";

import { Chip } from "@/components/ui/chip";
import { NumberInput } from "@/components/ui/number-input";
import { cn } from "@/lib/utils";

import CombatPicker from "./CombatPicker";
import type { RangedWeapon } from "./ranged-weapons";

/** One number, its name beside a box that fills the rest of its column; Theirs' name on the right. */
export function Field({
  label,
  value,
  onChange,
  end = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  end?: boolean;
}) {
  const input = (
    <NumberInput
      inputSize="sm"
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value.replace(/[^\d]/g, "").slice(0, 2))}
      className="min-w-0 px-1 text-center font-mono"
    />
  );
  return (
    <label
      className={cn(
        "grid items-center gap-2 text-xs font-bold text-faint",
        end ? "grid-cols-[minmax(0,1fr)_1.75rem] text-right" : "grid-cols-[1.75rem_minmax(0,1fr)]"
      )}
    >
      {end ? input : label}
      {end ? label : input}
    </label>
  );
}

/** Yours or Theirs: the model picked, then its numbers stacked under it, the column's width. */
export function Side({
  children,
  ...picker
}: ComponentProps<typeof CombatPicker> & { children: ReactNode }) {
  return (
    <div role="group" aria-label={picker.label} className="flex min-w-0 flex-col gap-2">
      <CombatPicker {...picker} />
      {children}
    </div>
  );
}

/** The ranged weapons a model carries, one chip each, when he has more than one to shoot with. */
export function WeaponChips({
  weapons,
  value,
  onChange,
}: {
  weapons: RangedWeapon[];
  value: number | null;
  onChange: (id: number) => void;
}) {
  if (weapons.length < 2) return null;
  return (
    <div role="group" aria-label="Weapon" className="flex flex-wrap gap-1.5">
      {weapons.map((weapon) => (
        <Chip
          key={weapon.id}
          pressed={weapon.id === value}
          className="min-w-0 max-w-full truncate"
          onClick={() => onChange(weapon.id)}
        >
          {weapon.name}
        </Chip>
      ))}
    </div>
  );
}

export function Result({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col items-center gap-0.5 border border-accent-line bg-surface px-2 py-2.5">
      <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-brass">{label}</span>
      <span className="font-display text-[22px] font-semibold text-accent-hi">{value}</span>
    </div>
  );
}
