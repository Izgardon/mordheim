import { Link, useSearchParams } from "react-router-dom";
import { ChevronDown, TriangleAlert } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Fold } from "@/components/ui/fold";
import { cn } from "@/lib/utils";

import type { HealthLine } from "../../types/warband-sheet";
import { rosterSectionId } from "../roster/RosterSection";
import { useHealthCollapsed } from "./health-view";

const SECTION_TITLE = { heroes: "Heroes", hired_swords: "Hired swords" } as const;
const LINE = "block w-full px-3 py-2 text-left text-[13px] text-ink hover:bg-raised";

const scrollToId = (id: string) =>
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView?.({ block: "start" }));

/**
 * The warband's health check (William, 2 Dec 2026, feature idea 9): everything the server warns of
 * about it and its units, one line each in its words, each leading where it is fixed: a unit's card
 * (opened, or in its Edit form), a roster section, or the most warriors setting (`onSettings` in a
 * workshop, the campaign's Settings otherwise). Only its editors get lines; with none it shows
 * nothing. Folded or not is remembered per warband in this browser. Titled Needs attention
 * (William, 7 Dec 2026: "don't call it health check on warband page").
 */
export default function HealthCheck({
  warbandId,
  lines,
  settingsPath,
  onSettings,
}: {
  warbandId: number;
  lines: HealthLine[];
  /** Where the most warriors setting is: the campaign's Settings page. */
  settingsPath?: string;
  /** A workshop's warband sets it in its own Settings dialog. */
  onSettings?: () => void;
}) {
  const { collapsed, toggle } = useHealthCollapsed(warbandId);
  const [params, setParams] = useSearchParams();
  if (!lines.length) return null;

  const openUnit = (key: string, edit: boolean) => {
    const next = new URLSearchParams(params);
    next.set("unit", key);
    if (edit) next.set("edit", "1");
    setParams(next, { replace: true });
    scrollToId(`unit-${key}`);
  };
  const lineFor = ({ message, target }: HealthLine) => {
    if ("unit" in target)
      return (
        <button
          type="button"
          className={LINE}
          onClick={() => openUnit(target.unit, Boolean(target.edit))}
        >
          {message}
        </button>
      );
    if ("section" in target)
      return (
        <button
          type="button"
          className={LINE}
          onClick={() => scrollToId(rosterSectionId(SECTION_TITLE[target.section]))}
        >
          {message}
        </button>
      );
    if (onSettings)
      return (
        <button type="button" className={LINE} onClick={onSettings}>
          {message}
        </button>
      );
    return settingsPath ? (
      <Link to={settingsPath} className={LINE}>
        {message}
      </Link>
    ) : (
      <span className={LINE}>{message}</span>
    );
  };

  return (
    // a warning plate in the danger red
    <Card
      as="section"
      plate
      aria-label="Needs attention"
      className="flex flex-col border-[#5a2019] bg-[#161212] bg-fill-warning"
    >
      <button
        type="button"
        aria-expanded={!collapsed}
        onClick={toggle}
        className="flex min-h-11 items-center gap-2 px-3 text-left"
      >
        <ChevronDown
          aria-hidden="true"
          className={cn("h-4 w-4 shrink-0 text-danger", collapsed && "-rotate-90")}
        />
        <TriangleAlert aria-hidden="true" className="h-4 w-4 shrink-0 text-danger" />
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-danger">
          Needs attention
        </span>
        <span className="text-xs text-muted-foreground">
          {lines.length} {lines.length === 1 ? "thing" : "things"} to look at
        </span>
      </button>
      <Fold open={!collapsed}>
        <ul className="m-0 flex list-none flex-col border-t border-line p-0">
          {lines.map((line, index) => (
            <li key={`${line.code}-${index}`} className="border-t border-line first:border-t-0">
              {lineFor(line)}
            </li>
          ))}
        </ul>
      </Fold>
    </Card>
  );
}
