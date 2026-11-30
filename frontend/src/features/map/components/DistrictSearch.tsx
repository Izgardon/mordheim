import { useId, useState } from "react";
import { Search } from "lucide-react";

import { cn } from "@/lib/utils";

import { searchDistricts } from "../map-graph";
import type { MapDistrict } from "../types";

/**
 * Find a district by name and jump to it: the matches show under the field as it is typed, those
 * starting with it first; Enter picks the first, the arrows move between them.
 */
export default function DistrictSearch({
  districts,
  onPick,
  className,
}: {
  districts: MapDistrict[];
  onPick: (district: MapDistrict) => void;
  className?: string;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const matches = searchDistricts(districts, query).slice(0, 8);
  const pick = (district: MapDistrict | undefined) => {
    if (!district) return;
    onPick(district);
    setQuery("");
    setActive(0);
  };

  return (
    <div className={cn("relative", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint"
      />
      <input
        type="search"
        role="combobox"
        aria-label="Find a district"
        aria-expanded={matches.length > 0}
        aria-controls={`${id}-list`}
        aria-activedescendant={matches.length ? `${id}-${active}` : undefined}
        placeholder="Find a district"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") pick(matches[active]);
          if (event.key === "Escape") setQuery("");
          if (event.key === "ArrowDown") setActive((at) => Math.min(at + 1, matches.length - 1));
          if (event.key === "ArrowUp") setActive((at) => Math.max(at - 1, 0));
        }}
        className="h-10 w-full border border-strong bg-panel pl-9 pr-3 text-sm text-ink placeholder:text-faint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      {matches.length ? (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute left-0 right-0 top-full z-40 m-0 mt-1 list-none border border-accent-line bg-panel p-1 shadow-[0_16px_40px_var(--color-shadow)]"
        >
          {matches.map((district, index) => (
            <li
              key={district.id}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === active}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => pick(district)}
              className={cn(
                "flex min-h-10 cursor-pointer items-center justify-between gap-2 px-3 text-sm text-ink",
                index === active && "bg-raised text-head"
              )}
            >
              <span>{district.name}</span>
              {district.holder ? (
                <span className="truncate text-xs text-muted-foreground">
                  {district.holder.name}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
