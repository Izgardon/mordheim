import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ModalSheet } from "@/components/ui/modal-sheet";
import type { PrebattleUnit } from "@/features/battles/components/prebattle/prebattle-types";
import { useCatalogue } from "@/lib/catalogue-queries";
import { itemStatsLine } from "@/features/items/item-kind";
import { beastProfile, itemRuleLines } from "@/features/items/utils/item-rules";
import { ProfileStrip, type CatalogueProfile } from "@/features/reference/profile";
import { cameThrough, unitGroups, useSkillGroups } from "@/features/skills/skill-groups";
import { cn } from "@/lib/utils";

import SpellDifficulty, { spellDifficulty } from "./SpellDifficulty";
import type { GearTab } from "./UnitCardParts";

type GearEntry = {
  key: string;
  name: string;
  kind: string;
  rules: { name: string; text: string }[];
  /** An Animal item's beast's profile (its specials are among `rules`). */
  profile?: CatalogueProfile | null;
  /** A spell's difficulty ("7", "Auto"), shown first on its line; "" or left out for none. */
  difficulty?: string;
  /** A single-use item: its id, how many it has and how many are used. */
  single?: { itemId: number; quantity: number; used: number };
};

type GearSheetProps = {
  campaignId: number;
  /** The unit and which list, or null when closed. */
  target: { unit: PrebattleUnit; tab: GearTab } | null;
  canAct: boolean;
  usedCount: (unitKey: string, itemId: number) => number;
  busyKey: string | null;
  onOpenChange: (open: boolean) => void;
  onUse: (unit: PrebattleUnit, itemId: number) => void;
  onUndoUse: (unit: PrebattleUnit, itemId: number) => void;
};

const TITLE: Record<GearTab, string> = { gear: "Gear", skills: "Skills", spells: "Spells" };

/**
 * The quick-gear sheet (design E): each item, skill or spell with its type, opening to its rules
 * and nothing else; a single-use item has Use (today's item use), and once used says so with Undo.
 */
export default function GearSheet({
  campaignId,
  target,
  canAct,
  usedCount,
  busyKey,
  onOpenChange,
  onUse,
  onUndoUse,
}: GearSheetProps) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const items = useCatalogue("items", campaignId, { enabled: target?.tab === "gear" }).data;
  const skills = useCatalogue("skills", campaignId, { enabled: target?.tab === "skills" }).data;
  const specials = useCatalogue("specials", campaignId, { enabled: target?.tab === "skills" }).data;
  const groups = useSkillGroups(campaignId);
  const spells = useCatalogue("spells", campaignId, { enabled: target?.tab === "spells" }).data;
  useEffect(() => setOpenKey(null), [target]);

  const unit = target?.unit;
  const his = unitGroups(groups, unit?.skillAccess ?? []);
  const entries: GearEntry[] = !unit
    ? []
    : target.tab === "gear"
      ? (unit.items ?? []).map((owned) => {
          const item = items.find((entry) => entry.id === owned.id);
          const single = unit.singleUseItems?.find((entry) => entry.id === owned.id);
          return {
            key: `item:${owned.id}`,
            name: owned.count > 1 ? `${owned.name} ×${owned.count}` : owned.name,
            kind: item ? itemStatsLine(item) : "Item",
            // the fluff stays on the item's page: this is the quick reference (William, 12 Nov 2026)
            rules: item ? itemRuleLines(item) : [],
            profile: item ? beastProfile(item) : null,
            single:
              owned.singleUse || single
                ? {
                    itemId: owned.id,
                    quantity: single?.quantity ?? owned.count,
                    used: usedCount(unit.key, owned.id),
                  }
                : undefined,
          };
        })
      : target.tab === "skills"
        ? [
            ...(unit.skills ?? []).map((owned) => {
              const skill = skills.find((entry) => entry.id === owned.id);
              const via = cameThrough(groups, owned.id, his);
              return {
                key: `skill:${owned.id}`,
                name: owned.name,
                kind: via ? `Skill · ${via.name}` : "Skill",
                rules: skill?.description ? [{ name: owned.name, text: skill.description }] : [],
              };
            }),
            ...(unit.specials ?? []).map((owned) => {
              const special = specials.find((entry) => entry.id === owned.id);
              return {
                key: `special:${owned.id}`,
                name: owned.name,
                kind: special?.type || "Special",
                rules: special?.description
                  ? [{ name: owned.name, text: special.description }]
                  : [],
              };
            }),
          ]
        : (unit.spells ?? []).map((owned) => {
            const spell = spells.find((entry) => entry.id === owned.id);
            return {
              key: `spell:${owned.id}`,
              name: owned.name,
              kind: spell?.type || "Spell",
              difficulty: spellDifficulty(owned.dc ?? spell?.dc),
              rules: spell?.description ? [{ name: "Effect", text: spell.description }] : [],
            };
          });

  return (
    <ModalSheet
      open={target !== null}
      onOpenChange={onOpenChange}
      kicker="Quick reference"
      // his whole name, as the note sheet's: a first word may be a title ("Count Mara")
      title={unit ? `${TITLE[target.tab]} · ${unit.displayName}` : "Gear"}
    >
      {entries.length === 0 ? (
        <p className="m-0 text-sm text-muted-foreground">Nothing here.</p>
      ) : null}
      <div className="flex flex-col gap-2">
        {entries.map((entry) => {
          const isOpen = openKey === entry.key;
          const single = entry.single;
          const usedUp = single ? single.used >= single.quantity : false;
          const busy = unit && single ? busyKey === `${unit.key}:${single.itemId}` : false;
          return (
            <div
              key={entry.key}
              className={cn(
                "flex flex-col border bg-surface",
                isOpen ? "border-accent-line" : "border-border"
              )}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenKey(isOpen ? null : entry.key)}
                className={cn(
                  "flex min-h-12 items-center justify-between gap-2.5 pr-3 text-left",
                  entry.difficulty ? "pl-0" : "pl-3"
                )}
              >
                {entry.difficulty ? <SpellDifficulty value={entry.difficulty} /> : null}
                <span className="flex flex-1 flex-col">
                  <span className="text-sm font-bold text-ink">{entry.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {entry.kind}
                    {single
                      ? ` · once per battle${single.used ? ` · ${single.used} of ${single.quantity} used` : ""}`
                      : ""}
                  </span>
                </span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 text-muted-foreground transition-transform",
                    isOpen && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </button>
              {isOpen ? (
                <div className="flex flex-col gap-1.5 px-3 pb-2.5">
                  {entry.profile ? <ProfileStrip profile={entry.profile} /> : null}
                  {entry.rules.length === 0 && !entry.profile ? (
                    <p className="m-0 text-[13px] text-muted-foreground">No rules written down.</p>
                  ) : null}
                  {entry.rules.map((rule) => (
                    <p key={rule.name} className="m-0 whitespace-pre-line text-[13px] text-text2">
                      <span className="font-bold text-accent-hi">{rule.name}</span>
                      {rule.text ? ` · ${rule.text}` : ""}
                    </p>
                  ))}
                  {single && unit && canAct ? (
                    <div className="flex gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={usedUp || busy}
                        onClick={() => onUse(unit, single.itemId)}
                        className="h-10 self-start"
                      >
                        {usedUp ? "Used" : "Use"}
                      </Button>
                      {single.used ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onUndoUse(unit, single.itemId)}
                          className="min-h-10 px-2 text-xs font-bold text-accent-text underline underline-offset-2"
                        >
                          Undo
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </ModalSheet>
  );
}
