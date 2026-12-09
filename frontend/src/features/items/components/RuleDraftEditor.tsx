import { ChevronDown, Plus, X } from "lucide-react";

import { Button } from "@components/button";
import { FieldError } from "@components/field-error";
import { IconButton } from "@components/icon-button";
import { Input } from "@components/input";
import { TEXTAREA } from "@/features/catalogue/components/form-layout";
import PrebattleRollFields from "@/features/catalogue/components/PrebattleRollFields";
import { nextRoll, tabFill } from "@/lib/tab-fill";
import { cn } from "@/lib/utils";

import type { RuleDraft } from "../utils/item-form-values";

type RuleDraftEditorProps = {
  rule: RuleDraft;
  index: number;
  idPrefix: string;
  error?: string;
  /** Open to its fields; closed it is its name alone (William, 7 Dec 2026). */
  open: boolean;
  onToggle: () => void;
  onChange: (rule: RuleDraft) => void;
  onRemove: () => void;
};

const LABEL = "flex flex-col gap-1 text-xs font-bold text-muted-foreground";

/**
 * One of a house item's rules: a shared rule (its name fixed, the item's own wording optional) or
 * one of its own (a name, its text and its pre-battle roll), either with an optional D6 table of
 * rolls and results. It folds to its name (William, 7 Dec 2026: "should be able to minimise rules
 * when creating or editing items (should be expandable)").
 */
export default function RuleDraftEditor({
  rule,
  index,
  idPrefix,
  error,
  open,
  onToggle,
  onChange,
  onRemove,
}: RuleDraftEditorProps) {
  const id = (field: string) => `${idPrefix}-${field}-${index}`;
  const setRow = (at: number, patch: Partial<RuleDraft["d6"][number]>) =>
    onChange({ ...rule, d6: rule.d6.map((row, i) => (i === at ? { ...row, ...patch } : row)) });

  const title = rule.ruleId ? rule.name : rule.name.trim() || "New rule";
  return (
    <div className="space-y-2.5 border border-border bg-surface p-3">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={onToggle}
          className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 text-brass transition-transform",
              !open && "-rotate-90"
            )}
            aria-hidden="true"
          />
          <span className="min-w-0 truncate">{title}</span>
          {/* only a shared rule is tagged: one of the item's own is the plain case (William, 9 Dec
              2026: "why does a new rule say This Item next to it", as the card dropped it on 7 Nov) */}
          {rule.ruleId ? (
            <span className="shrink-0 border border-line px-1.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              shared rule
            </span>
          ) : null}
          {!open && rule.d6.length ? (
            <span className="shrink-0 text-xs font-normal text-muted-foreground">D6 table</span>
          ) : null}
        </button>
        <IconButton
          look="plain"
          className="h-8 w-8"
          onClick={onRemove}
          aria-label={`Remove the rule ${rule.name || index + 1}`}
        >
          <X aria-hidden="true" />
        </IconButton>
      </div>
      {open ? (
        <>
          {rule.ruleId ? null : (
            <label className={LABEL} htmlFor={id("name")}>
              Name
              <Input
                id={id("name")}
                inputSize="sm"
                value={rule.name}
                aria-invalid={Boolean(error)}
                placeholder="Rule name"
                onChange={(event) => onChange({ ...rule, name: event.target.value })}
              />
              <FieldError message={error} />
            </label>
          )}
          <label className={LABEL} htmlFor={id("text")}>
            {rule.ruleId ? "This item's own wording (optional)" : "Text"}
            <textarea
              id={id("text")}
              className={TEXTAREA.replace("min-h-[120px]", "min-h-[72px]")}
              value={rule.text}
              placeholder={rule.ruleId ? "Leave blank to use the shared rule's text." : undefined}
              onChange={(event) => onChange({ ...rule, text: event.target.value })}
            />
          </label>
          {rule.ruleId ? null : (
            <PrebattleRollFields
              layout="dialog"
              idPrefix={id("rule")}
              values={rule}
              onChange={(prebattle) => onChange({ ...rule, ...prebattle })}
            />
          )}
          {rule.d6.length ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-muted-foreground">D6 table</span>
              {rule.d6.map((row, at) => (
                <div key={at} className="flex items-center gap-2">
                  <Input
                    inputSize="sm"
                    aria-label={`Roll ${at + 1}`}
                    className="w-20 font-mono"
                    placeholder={nextRoll(rule.d6[at - 1]?.roll, "1-2")}
                    onKeyDown={tabFill(nextRoll(rule.d6[at - 1]?.roll, "1-2"), (roll) =>
                      setRow(at, { roll })
                    )}
                    value={row.roll}
                    onChange={(event) => setRow(at, { roll: event.target.value })}
                  />
                  <Input
                    inputSize="sm"
                    aria-label={`Result ${at + 1}`}
                    placeholder="Result"
                    value={row.result}
                    onChange={(event) => setRow(at, { result: event.target.value })}
                  />
                  <button
                    type="button"
                    aria-label={`Remove row ${at + 1}`}
                    onClick={() => onChange({ ...rule, d6: rule.d6.filter((_, i) => i !== at) })}
                    className="text-muted-foreground hover:text-head"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => onChange({ ...rule, d6: [...rule.d6, { roll: "", result: "" }] })}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {rule.d6.length ? "Add a row" : "Add a D6 table"}
            </Button>
            {rule.kept.length ? (
              <span className="text-xs text-muted-foreground">
                Keeps its{" "}
                {rule.kept.length === 1 ? "other table" : `${rule.kept.length} other tables`}.
              </span>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  );
}
