import { useState } from "react";
import { Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { SIGIL_GROUPS, type SigilName, type SigilOption } from "../heraldry";
import { Sigil } from "../Sigil";

import { PICKED, TILE } from "./tiles";

/** The groups holding what `query` finds (by name or by the words each is known by). */
export function findSigils(query: string) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found = (sigil: SigilOption) => {
    const text = `${sigil.name} ${sigil.words} ${sigil.key}`.toLowerCase();
    return words.every((word) => text.includes(word));
  };
  return SIGIL_GROUPS.map((group) => ({ ...group, sigils: group.sigils.filter(found) })).filter(
    (group) => group.sigils.length
  );
}

/** The sigils as one radio group, under their themes' headings, with a search above them. */
export function SigilPicker({
  value,
  onPick,
}: {
  value: SigilName | null;
  onPick: (sigil: SigilName) => void;
}) {
  const [query, setQuery] = useState("");
  const groups = findSigils(query);
  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint"
        />
        <Input
          type="search"
          aria-label="Find a sigil"
          placeholder="Find a sigil"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="pl-9"
        />
      </div>
      <div role="radiogroup" aria-label="Sigil" className="flex flex-col gap-3">
        {groups.map((group) => (
          <div key={group.name} className="flex flex-col gap-1.5">
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-faint">
              {group.name}
            </span>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(48px,1fr))] gap-2">
              {group.sigils.map((sigil) => (
                <button
                  key={sigil.key}
                  type="button"
                  role="radio"
                  aria-checked={sigil.key === value}
                  aria-label={sigil.name}
                  title={sigil.name}
                  onClick={() => onPick(sigil.key)}
                  className={cn(TILE, "h-12", sigil.key === value && PICKED)}
                >
                  <Sigil sigil={sigil.key} className="h-7 w-7" />
                </button>
              ))}
            </div>
          </div>
        ))}
        {groups.length ? null : <p className="m-0 text-sm text-text2">No sigil called that.</p>}
      </div>
    </div>
  );
}
