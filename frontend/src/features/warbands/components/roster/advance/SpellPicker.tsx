import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { SearchCombobox, SearchSelect } from "@/components/ui/search-select";
import { useSettingsById } from "@/features/campaigns/api/settings-queries";
import { spellOption, warnedLast } from "@/features/catalogue/search-options";
import type { Spell } from "@/features/spells/types/spell-types";
import { useCatalogue } from "@/lib/catalogue-queries";
import { rollDie } from "@/lib/dice";

import { spellResult, spellRollResult } from "./advance-table";
import DiceTable from "./DiceTable";
import RollField from "./RollField";

/** What a spell gives him: whether he knows it (it gets 1 easier) and its difficulty for him. */
type Gives = { spell: Spell; known: boolean; difficulty: string };

/** A spell an advance gives: rolled on a lore's table, or picked (a row with no roll, or by hand). */
export type SpellChoice = ({ mode: "roll"; lore: string; roll: number } | { mode: "pick" }) & Gives;

const fold = (text?: string | null) => (text ?? "").trim().toLowerCase();

/**
 * A new spell, guided (William): pick one of his lores (those his template fighter casts from,
 * then those he already has a spell from) and roll a D6 on its table, or click a row; a spell he
 * knows gets 1 easier for him ("Difficulty 7 → 6"). Another lore is offered greyed under Show all,
 * still pickable. A spell with no roll ("–") is never rolled, only clicked. A roll with no spell on
 * it is rolled again (William, 27 Nov 2026, of the three-spell lores on a D6: "a 4 to 6 is rolled
 * again"): the Roll button rolls until it lands on one, and a typed one says to roll again. With
 * no lore of his yet any lore will do, with a warning, from a searchable dropdown (William,
 * 24 Dec 2026: "its just a massive list of all the lores"). "Pick instead" chooses any spell by
 * hand, with a warning.
 */
export default function SpellPicker({
  campaignId,
  known,
  lores: his = [],
  value,
  onChange,
}: {
  campaignId: number;
  /** The spells he has. */
  known: Spell[];
  /** The lores he casts from (his `available_spell_types`, copied from his template fighter). */
  lores?: string[];
  value: SpellChoice | null;
  onChange: (choice: SpellChoice | null) => void;
}) {
  const spells = useCatalogue("spells", campaignId).data ?? [];
  const settings = useSettingsById();
  const knownLores = known.map((spell) => spell.type?.trim()).filter(Boolean) as string[];
  const own = [...new Map([...his, ...knownLores].map((name) => [fold(name), name])).values()];
  const tabled = [...new Set(spells.filter((s) => s.roll).map((s) => s.type?.trim() ?? ""))];
  const others = tabled
    .filter((name) => name && !own.some((mine) => fold(mine) === fold(name)))
    .sort();
  const [all, setAll] = useState(false);
  const lores = own.length ? own : tabled.filter(Boolean).sort();
  const [lore, setLore] = useState<string | null>(lores.length === 1 ? lores[0] : null);
  const [picking, setPicking] = useState(value?.mode === "pick");
  const table = spells
    .filter((spell) => lore && fold(spell.type) === fold(lore))
    .sort((a, b) => (a.roll ?? 99) - (b.roll ?? 99) || a.name.localeCompare(b.name));
  const roll = value?.mode === "roll" ? value.roll : null;
  const prayers = table.some((spell) => spell.is_prayer);
  const faces = new Set(table.map((spell) => spell.roll).filter((face) => face && face <= 6));
  const [missed, setMissed] = useState<number | null>(null);

  const rolled = (next: number | null) => {
    const result = lore && next !== null ? spellRollResult(table, known, next) : null;
    setMissed(next !== null && !result ? next : null);
    onChange(result && lore ? { mode: "roll", lore, roll: next!, ...result } : null);
  };
  const pickLore = (name: string | null) => {
    setLore(name);
    setMissed(null);
    onChange(null);
  };
  /** A D6 rolled until it lands on a spell of the table. */
  const rollSpell = () => {
    let face = rollDie(6);
    while (!faces.has(face)) face = rollDie(6);
    return face;
  };

  if (picking) {
    return (
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-danger">Picked by hand, not rolled</span>
        {value?.mode === "pick" ? (
          <span className="text-sm font-bold text-head">
            {value.spell.name}
            <span className="font-normal text-muted-foreground"> · {value.spell.type}</span>
          </span>
        ) : (
          <SearchCombobox
            inline
            label="Search spells"
            placeholder="Search spells"
            emptyText="No spell matches."
            options={warnedLast(spells.map((spell) => spellOption(spell, settings)))}
            onPick={(option) => {
              const spell = spells.find((entry) => entry.id === Number(option.id));
              onChange(spell ? { mode: "pick", ...spellResult(spell, known) } : null);
            }}
          />
        )}
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          onClick={() => {
            setPicking(false);
            onChange(null);
          }}
        >
          Roll instead
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {own.length ? (
        <div role="group" aria-label="Lores" className="flex flex-wrap gap-1.5">
          {[...lores, ...(all ? others : [])].map((name) => (
            <Chip
              key={name}
              pressed={lore === name}
              className={lores.includes(name) ? undefined : "opacity-60"}
              title={lores.includes(name) ? undefined : "Not one of their lores"}
              onClick={() => pickLore(name)}
            >
              {name}
            </Chip>
          ))}
          {others.length ? (
            <Chip pressed={all} onClick={() => setAll(!all)}>
              Show all
            </Chip>
          ) : null}
        </div>
      ) : (
        <>
          <span className="text-xs font-semibold text-danger">They know no lore yet: any lore</span>
          <SearchSelect
            label="Lore"
            placeholder="Search lores"
            emptyText="No lore matches."
            options={lores.map((name) => ({ id: name, title: name }))}
            limit={lores.length}
            value={lore ? { id: lore, title: lore } : null}
            onChange={(option) => pickLore(option?.title ?? null)}
          />
        </>
      )}
      {lore && !lores.includes(lore) ? (
        <span className="text-xs font-semibold text-danger">Not one of their lores</span>
      ) : null}
      {lore ? (
        <>
          <RollField
            dice={1}
            value={roll ?? missed}
            onChange={rolled}
            roll={faces.size ? rollSpell : undefined}
          />
          {missed !== null ? (
            <span className="text-xs font-semibold text-danger">
              No {prayers ? "prayer" : "spell"} on a {missed}: roll again
            </span>
          ) : null}
          <DiceTable
            label={`${lore} ${prayers ? "prayers" : "spells"}`}
            columns={["D6", prayers ? "Prayer" : "Spell", "Difficulty"]}
            current={value ? String(value.spell.id) : undefined}
            onPick={(key) => {
              const spell = table.find((entry) => String(entry.id) === key);
              if (spell?.roll) rolled(spell.roll);
              else if (spell) onChange({ mode: "pick", ...spellResult(spell, known) });
            }}
            rows={table.map((spell) => ({
              key: String(spell.id),
              roll: spell.roll ? String(spell.roll) : "–",
              result: spell.name,
              aside: spellResult(spell, known).difficulty,
            }))}
          />
        </>
      ) : null}
      <Button
        variant="ghost"
        size="sm"
        className="self-start"
        onClick={() => {
          setPicking(true);
          onChange(null);
        }}
      >
        Pick instead
      </Button>
    </div>
  );
}
