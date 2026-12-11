import { useEffect, useState } from "react";

import { Chip } from "@/components/ui/chip";
import { ModalSheet } from "@/components/ui/modal-sheet";
import type { UnitStats } from "@/features/battles/components/prebattle/prebattle-types";
import {
  CRITICAL_HIT_TABLES,
  MELEE_CRITICAL_TABLES,
  RANGED_CRITICAL_TABLES,
} from "@/features/battles/data/critical-hits";
import { MISFIRE_TABLE } from "@/features/battles/data/misfire";

import {
  formatToHit,
  meleeToHit,
  RANGED_MODIFIERS,
  rangedToHit,
  saveAfter,
  saveModifier,
  toWound,
} from "./combat-helpers";
import { Field, Result, Side, WeaponChips } from "./CombatFields";
import type { CombatOption } from "./CombatPicker";
import CriticalTables from "./CriticalTables";
import { shotStrength, type RangedWeapon } from "./ranged-weapons";

type CombatSheetProps = {
  kind: "melee" | "ranged" | null;
  /** Ranged: only your models with a ranged weapon, each with its weapons. */
  yours: CombatOption[];
  theirs: CombatOption[];
  onOpenChange: (open: boolean) => void;
};

type Numbers = { skill: string; strength: string; toughness: string; save: string };

const num = (value: string) => Number.parseInt(value, 10) || 0;
const text = (value: number | null | undefined) => (typeof value === "number" ? String(value) : "");

/**
 * Melee and Ranged (design E): your model and theirs, the top of each list at first, and their
 * numbers, which stay typeable, give the roll to hit, to wound and the save left; the critical hit tables sit underneath, minimised. Yours and
 * Theirs are two columns, each picker over its numbers at the column's width, so nothing is cut
 * off on a phone (William, 24 Nov 2026: "2 columns of yours and theirs with all inputs taking up
 * full width"). Ranged fills your S from the weapon picked, never the model's (William, 10 Dec 2026:
 * "ranged attacks dont use the models strength").
 */
export default function CombatSheet({ kind, yours, theirs, onOpenChange }: CombatSheetProps) {
  const [mineKey, setMineKey] = useState("");
  const [theirKey, setTheirKey] = useState("");
  const [mine, setMine] = useState<Numbers>({
    skill: "3",
    strength: "3",
    toughness: "3",
    save: "",
  });
  const [their, setTheir] = useState<Numbers>({
    skill: "3",
    strength: "3",
    toughness: "3",
    save: "",
  });
  const [modifiers, setModifiers] = useState<string[]>([]);
  const [weaponId, setWeaponId] = useState<number | null>(null);

  const fromStats = (
    stats: Partial<UnitStats>,
    skill: "weapon_skill" | "ballistic_skill"
  ): Numbers => ({
    skill: text(stats[skill]),
    strength: text(stats.strength),
    toughness: text(stats.toughness),
    save: text(stats.armour_save),
  });
  const skillKey = kind === "ranged" ? "ballistic_skill" : "weapon_skill";
  const mineOption = yours.find((entry) => entry.key === mineKey);
  const shot = (option: CombatOption, weapon: RangedWeapon) =>
    text(shotStrength(weapon.shot, option.stats.strength));
  const pickMine = (key: string) => {
    setMineKey(key);
    const option = yours.find((entry) => entry.key === key);
    const weapon = kind === "ranged" ? option?.weapons?.[0] : undefined;
    setWeaponId(weapon?.id ?? null);
    if (!option) return;
    const numbers = fromStats(option.stats, skillKey);
    setMine(weapon ? { ...numbers, strength: shot(option, weapon) } : numbers);
  };
  const pickWeapon = (id: number) => {
    setWeaponId(id);
    const weapon = mineOption?.weapons?.find((entry) => entry.id === id);
    if (mineOption && weapon) setMine({ ...mine, strength: shot(mineOption, weapon) });
  };
  const pickTheirs = (key: string) => {
    setTheirKey(key);
    const option = theirs.find((entry) => entry.key === key);
    if (option) setTheir(fromStats(option.stats, "weapon_skill"));
  };
  // each opening starts on the top model of each side, its numbers filled in (William, 25 Nov
  // 2026: "just default to the top result"); the boxes stay editable
  useEffect(() => {
    setModifiers([]);
    if (!kind) return;
    pickMine(yours[0]?.key ?? "");
    pickTheirs(theirs[0]?.key ?? "");
    // the options as they stand when it opens; a later change leaves the pick alone
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const modifier = RANGED_MODIFIERS.filter((entry) => modifiers.includes(entry.id)).reduce(
    (sum, entry) => sum + entry.value,
    0
  );
  const hit =
    kind === "ranged"
      ? formatToHit(rangedToHit(num(mine.skill), modifier))
      : formatToHit(meleeToHit(num(mine.skill), num(their.skill)));
  const wound = toWound(num(mine.strength), num(their.toughness));
  const save = saveAfter(their.save ? num(their.save) : null, num(mine.strength));
  const crits = CRITICAL_HIT_TABLES.filter((table) =>
    (kind === "ranged" ? RANGED_CRITICAL_TABLES : MELEE_CRITICAL_TABLES).includes(table.id)
  );
  const tables = kind === "ranged" ? [...crits, MISFIRE_TABLE] : crits;

  return (
    <ModalSheet
      open={kind !== null}
      onOpenChange={onOpenChange}
      kicker="To hit, to wound, crits"
      title={kind === "ranged" ? "Ranged" : "Melee"}
    >
      {/* a thin rule between Yours and Theirs (William, 24 Nov 2026) */}
      <div className="grid grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] items-stretch gap-3">
        <Side label="Yours" options={yours} value={mineKey} onChange={pickMine}>
          {kind === "ranged" && yours.length === 0 ? (
            <p className="m-0 text-xs text-muted-foreground">
              None of your models carry a ranged weapon.
            </p>
          ) : null}
          {kind === "ranged" ? (
            <WeaponChips
              weapons={mineOption?.weapons ?? []}
              value={weaponId}
              onChange={pickWeapon}
            />
          ) : null}
          <Field
            label={kind === "ranged" ? "BS" : "WS"}
            value={mine.skill}
            onChange={(skill) => setMine({ ...mine, skill })}
          />
          <Field
            label="S"
            value={mine.strength}
            onChange={(strength) => setMine({ ...mine, strength })}
          />
        </Side>
        <div aria-hidden="true" className="bg-line" />
        <Side label="Theirs" options={theirs} value={theirKey} onChange={pickTheirs} end>
          {kind === "melee" ? (
            <Field
              end
              label="WS"
              value={their.skill}
              onChange={(skill) => setTheir({ ...their, skill })}
            />
          ) : null}
          <Field
            end
            label="T"
            value={their.toughness}
            onChange={(toughness) => setTheir({ ...their, toughness })}
          />
          <Field
            end
            label="Sv"
            value={their.save}
            onChange={(value) => setTheir({ ...their, save: value })}
          />
        </Side>
      </div>
      {kind === "ranged" ? (
        <div role="group" aria-label="Modifiers" className="flex flex-wrap gap-1.5">
          {RANGED_MODIFIERS.map((entry) => {
            const on = modifiers.includes(entry.id);
            return (
              <Chip
                key={entry.id}
                pressed={on}
                onClick={() =>
                  setModifiers(
                    on ? modifiers.filter((id) => id !== entry.id) : [...modifiers, entry.id]
                  )
                }
              >
                {entry.label} {entry.value > 0 ? "+1" : "−1"}
              </Chip>
            );
          })}
        </div>
      ) : null}
      <div className="grid grid-cols-3 gap-1.5">
        <Result label="To hit" value={hit} />
        <Result label="To wound" value={wound === null ? "–" : `${wound}+`} />
        <Result label="Their save" value={save === null ? "None" : `${save}+`} />
      </div>
      <p className="m-0 text-xs text-muted-foreground">
        Strength {num(mine.strength) || "–"} takes {saveModifier(num(mine.strength))} off the save.
      </p>
      <CriticalTables tables={tables} />
    </ModalSheet>
  );
}
