import type { LucideIcon } from "lucide-react";
import { BookOpenText, LayoutGrid, Map, MapPinned, Tent } from "lucide-react";
import type { IconType } from "react-icons";
import {
  GiBrutalHelm,
  GiBattleGear,
  GiCheckedShield,
  GiCrownCoin,
  GiDramaMasks,
  GiPawPrint,
  GiQuillInk,
  GiRuleBook,
  GiRuneStone,
  GiScrollUnfurled,
  GiSpellBook,
  GiYinYang,
} from "react-icons/gi";

import type { CampaignSummary } from "@/features/campaigns/types/campaign-types";

type CampaignNavFlags = Pick<
  CampaignSummary,
  "enable_locations" | "enable_encampments" | "enable_map"
>;

export type NavLink = {
  label: string;
  /** Below `/campaigns/:id`; "" is the overview. */
  path: string;
  icon?: LucideIcon | IconType;
};

/**
 * The References section (William, 7 Nov 2026: "split references section into references and
 * rules"): the catalogue's pages, in the rail's order (design E), Warbands last (William, 23 Nov
 * 2026: "move warbands reference nav item to the bottom of its section"), each with its game icon
 * (William, 26 Nov 2026: his picks from a sheet of options).
 */
export const REFERENCE_LINKS: NavLink[] = [
  { label: "Wargear", path: "items", icon: GiBattleGear },
  { label: "Skills", path: "skills", icon: GiRuneStone },
  { label: "Spells", path: "spells", icon: GiSpellBook },
  { label: "Specials", path: "boons-banes", icon: GiYinYang },
  { label: "Bestiary", path: "bestiary", icon: GiPawPrint },
  { label: "Hired swords", path: "hired-swords", icon: GiCrownCoin },
  { label: "Dramatis personae", path: "dramatis-personae", icon: GiDramaMasks },
  { label: "Warband lists", path: "warband-templates", icon: GiCheckedShield },
];

/** The Rules section: the rulebook, the campaign's house rules and its own campaign rules. */
export const RULES_LINKS: NavLink[] = [
  { label: "Rules", path: "rules", icon: GiRuleBook },
  { label: "House rules", path: "house-rules", icon: GiQuillInk },
  { label: "Campaign rules", path: "campaign-rules", icon: GiScrollUnfurled },
];

/**
 * The rail's and the Reference sheet's two sections, References (the Search everything field at
 * its head) then Rules; on a phone they share one navbar button.
 */
export const REFERENCE_SECTIONS: { title: string; links: NavLink[] }[] = [
  { title: "References", links: REFERENCE_LINKS },
  { title: "Rules", links: RULES_LINKS },
];

/** Search everything's page, the field at the head of References opens. */
const SEARCH_PATH = "search";

/**
 * "Campaign": the overview (its link named Campaign: William, 4 Dec 2026, "can overview nav item
 * just be called Campaign"), the scenarios (William, 24 Nov 2026), then the Encampments page and
 * the campaign map (William, 30 Nov 2026) while the campaign has them switched on, campaign pages
 * and not the warband's (William, 2 Dec 2026: "encampments and map should be a campaign page not
 * warband page link"); a phone reaches all but the overview from the overview.
 */
export function campaignLinks(campaign: CampaignNavFlags): NavLink[] {
  return [
    { label: "Campaign", path: "", icon: LayoutGrid },
    { label: "Scenarios", path: "scenarios", icon: BookOpenText },
    ...(campaign.enable_encampments
      ? [{ label: "Encampments", path: "encampments", icon: Tent }]
      : []),
    ...(campaign.enable_map ? [{ label: "Campaign map", path: "map", icon: MapPinned }] : []),
  ];
}

/**
 * "My warband": the warband and the campaign's Trade locations page (William, 7 Nov 2026:
 * "clicking locations in nav takes you there"; named Trade locations on 23 Nov), the last when
 * the campaign has it switched on.
 */
export function warbandLinks(campaign: CampaignNavFlags): NavLink[] {
  return [
    { label: "Warband", path: "warband", icon: GiBrutalHelm },
    ...(campaign.enable_locations
      ? [{ label: "Trade locations", path: "locations", icon: Map }]
      : []),
  ];
}

const SECTION_TITLES: Record<string, string> = {
  warband: "Warband",
  warbands: "Warband",
  encampments: "Encampments",
  map: "Campaign map",
  locations: "Trade locations",
  scenarios: "Scenarios",
  settings: "Settings",
  account: "Account",
  battles: "Battle",
  [SEARCH_PATH]: "Search everything",
  ...Object.fromEntries(
    [...REFERENCE_LINKS, ...RULES_LINKS].map((link) => [link.path, link.label])
  ),
};

const parts = (pathname: string) => pathname.split("/").filter(Boolean);
const section = (pathname: string) => parts(pathname)[2] ?? "";
/** The Battles page itself (`/campaigns/:id/battles`), not one battle. */
const isBattlesPage = (pathname: string) =>
  section(pathname) === "battles" && parts(pathname).length === 3;

/**
 * One battle's screens (`battles/:id/...`), which bring the battle bar and tools on a phone; the
 * Battles page itself keeps the campaign's nav.
 */
export const isBattlePath = (pathname: string) =>
  section(pathname) === "battles" && parts(pathname).length > 3;

/** A battle's Aftermath (`battles/:id/postbattle`): part of your warband's post-game. */
export const isAftermathPath = (pathname: string) => /\/battles\/\d+\/postbattle/.test(pathname);

/** The phone's top-bar title for a campaign path (`/campaigns/:id/<section>/...`). */
export function campaignSectionTitle(pathname: string) {
  if (isBattlesPage(pathname)) return "Battles";
  if (section(pathname) === "warbands" && parts(pathname)[4] === "fallen") return "Fallen";
  return SECTION_TITLES[section(pathname)] ?? "Campaign";
}

export type MobileNavId = "campaign" | "warband" | "battle" | "reference" | "settings";

/** Which bottom-nav item a campaign path belongs to. */
export function mobileNavActiveId(pathname: string): MobileNavId {
  const current = section(pathname);
  if (isAftermathPath(pathname)) return "warband";
  // A battle and the Battles page (where Battle leads with none to rejoin).
  if (current === "battles") return "battle";
  if (current === "settings" || current === "account") return "settings";
  if (["warband", "warbands", "locations"].includes(current)) return "warband";
  if (current === SEARCH_PATH) return "reference";
  if (REFERENCE_SECTIONS.some(({ links }) => links.some((link) => link.path === current)))
    return "reference";
  return "campaign";
}
