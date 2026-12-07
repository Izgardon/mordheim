import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronLeft } from "lucide-react";

import { workshopPath } from "../paths";
import {
  readOrigin,
  workshopPlace,
  type WorkshopOrigin,
  type WorkshopPlace,
} from "../workshop-focus";
import WorkshopNav from "./WorkshopNav";

/** The way back: a chevron and where it goes. */
function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="-mb-2 flex min-h-11 min-w-0 max-w-full items-center gap-1 self-start text-sm font-bold text-text2 hover:text-head"
    >
      <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="truncate">{label}</span>
    </Link>
  );
}

/**
 * The warband or list a reference page was opened from. Kept while the player moves between the
 * reference pages, whose own links (a filter, a sort) carry no router state, and dropped on any
 * other workshop page.
 */
function useOrigin(place: WorkshopPlace, state: unknown) {
  const [kept, setKept] = useState<WorkshopOrigin | null>(null);
  const origin = place === "reference" ? (readOrigin(state) ?? kept) : null;
  if (origin?.path !== kept?.path || origin?.label !== kept?.label) setKept(origin);
  return origin;
}

/**
 * The head of every workshop page (William, 7 Dec 2026: "when on a warband or a list in workshop
 * it should be fully focused on that one, I shouldn't be able to see other warbands or lists at
 * the top, just need a clear back button"): a warband's or list's page has the way back to the
 * workshop alone; a reference page opened from its Reference goes back to it; every other page has
 * Home and the workshop's nav. While loading, the way back alone.
 */
export default function WorkshopTop({
  workshopId,
  loading = false,
}: {
  workshopId: number;
  loading?: boolean;
}) {
  const location = useLocation();
  const base = workshopPath(workshopId);
  const place = workshopPlace(location.pathname.slice(base.length).replace(/^\//, ""));
  const origin = useOrigin(place, location.state);

  if (place === "warband") return <BackLink to={base} label="Workshop" />;
  if (place === "list") return <BackLink to={workshopPath(workshopId, "lists")} label="Workshop" />;
  return (
    <>
      {origin ? (
        <BackLink to={origin.path} label={origin.label} />
      ) : (
        <BackLink to="/campaigns" label="Home" />
      )}
      {loading ? null : <WorkshopNav workshopId={workshopId} from={origin} />}
    </>
  );
}
