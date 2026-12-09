import { apiRequest } from "@/lib/api-client";
import { socketIdHeaders } from "@/lib/realtime/socket-headers";

/** The server's catalogue kinds that keep an archive (core/catalogue/archived.py). */
export type ArchivedKind =
  | "items"
  | "skills"
  | "skill_groups"
  | "spells"
  | "specials"
  | "races"
  | "bestiary"
  | "hired_swords"
  | "dramatis_personae"
  | "warband_templates"
  | "exploration_charts"
  | "plots"
  | "scenarios";

/** One archived entry, or a book entry removed for the campaign (`book`). */
export type ArchivedEntry = {
  id: number;
  name: string;
  /** Its type ("Weapon", a lore), blank for a kind without one. */
  line: string;
  book: boolean;
  archived_at: string | null;
};

/** A kind holding something: its page's name, the lists its Restore changes and its entries. */
export type ArchivedGroup = {
  kind: ArchivedKind;
  label: string;
  /** The server's catalogue lists a Restore of the kind changes (`catalogue.changed` kinds). */
  lists: string[];
  entries: ArchivedEntry[];
};

export type ArchivedCatalogue = { kinds: ArchivedGroup[] };

/** Each kind's path, as its own routes name it. */
const PATHS: Record<ArchivedKind, string> = {
  items: "items",
  skills: "skills",
  skill_groups: "skill-groups",
  spells: "spells",
  specials: "special",
  races: "races",
  bestiary: "bestiary",
  hired_swords: "hired-swords",
  dramatis_personae: "dramatis-personae",
  warband_templates: "warband-templates",
  exploration_charts: "exploration-charts",
  plots: "plots",
  scenarios: "scenarios",
};

/** `GET campaigns/:id/catalogue/archived/`: the kinds holding archived entries, in order. */
export function getArchivedCatalogue(campaignId: number, signal?: AbortSignal) {
  return apiRequest<ArchivedCatalogue>(`/campaigns/${campaignId}/catalogue/archived/`, { signal });
}

/**
 * `POST <kind>/:id/restore/`: back in the campaign's lists; a book entry names the campaign it was
 * removed from.
 */
export function restoreArchived(kind: ArchivedKind, entry: ArchivedEntry, campaignId: number) {
  return apiRequest<unknown>(`/${PATHS[kind]}/${entry.id}/restore/`, {
    method: "POST",
    headers: socketIdHeaders(),
    body: entry.book ? { campaign_id: campaignId } : undefined,
  });
}
