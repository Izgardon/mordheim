import { CONTENT_KINDS } from "./paths";

/** The warband or list a reference page was opened from, which its back link returns to. */
export type WorkshopOrigin = { path: string; label: string };

/**
 * Where a workshop path is (William, 7 Dec 2026: "when on a warband or a list in workshop it should
 * be fully focused on that one"): a warband's or a list's own page, a reference page, or an index.
 */
export type WorkshopPlace = "warband" | "list" | "reference" | "index";

export function workshopPlace(rest: string): WorkshopPlace {
  const [section = "", id] = rest.split("/");
  if (section === "warbands" && id) return "warband";
  if (section === "lists" && id) return "list";
  if (CONTENT_KINDS.some((kind) => kind.path === section)) return "reference";
  return "index";
}

/** The router state a Reference menu's link carries. */
export const originState = (origin: WorkshopOrigin) => ({ workshopOrigin: origin });

export function readOrigin(state: unknown): WorkshopOrigin | null {
  if (!state || typeof state !== "object" || !("workshopOrigin" in state)) return null;
  const origin = (state as { workshopOrigin: unknown }).workshopOrigin;
  if (!origin || typeof origin !== "object") return null;
  const { path, label } = origin as Partial<WorkshopOrigin>;
  return typeof path === "string" && typeof label === "string" ? { path, label } : null;
}
